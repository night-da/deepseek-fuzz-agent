#include <archive.h>
#include <archive_entry.h>
#include <stddef.h>
#include <stdint.h>
#include <stdlib.h>
#include <string.h>

/* In-memory callback client data; must outlive archive_read_free(). */
struct mem {
    const uint8_t *data;
    size_t size;
    size_t pos;
};

static la_ssize_t mem_read(struct archive *a, void *cd, const void **buf) {
    struct mem *m = (struct mem *)cd;
    size_t avail;
    (void)a;
    if (m->pos >= m->size) {
        *buf = NULL;
        return 0;
    }
    avail = m->size - m->pos;
    if (avail > 4096)
        avail = 4096;
    *buf = m->data + m->pos;
    m->pos += avail;
    return (la_ssize_t)avail;
}

static la_int64_t mem_skip(struct archive *a, void *cd, la_int64_t req) {
    struct mem *m = (struct mem *)cd;
    size_t avail;
    (void)a;
    if (req < 0)
        return 0;
    avail = m->size - m->pos;
    if ((size_t)req > avail)
        req = (la_int64_t)avail;
    m->pos += (size_t)req;
    return req;
}

static la_int64_t mem_seek(struct archive *a, void *cd, la_int64_t off, int whence) {
    struct mem *m = (struct mem *)cd;
    la_int64_t base;
    (void)a;
    switch (whence) {
    case SEEK_SET: base = 0; break;
    case SEEK_CUR: base = (la_int64_t)m->pos; break;
    case SEEK_END: base = (la_int64_t)m->size; break;
    default: return -1;
    }
    if (off < -base || off > (la_int64_t)m->size - base)
        return -1;
    m->pos = (size_t)(base + off);
    return (la_int64_t)m->pos;
}

static int mem_close(struct archive *a, void *cd) {
    (void)a; (void)cd;
    return ARCHIVE_OK;
}

static void inspect_entry(struct archive *r, struct archive_entry *e) {
    const char *p;
    unsigned long fl = 0;
    size_t msz = 0;
    const void *meta;

    p = archive_entry_pathname(e);
    (void)p;
    (void)archive_entry_pathname_utf8(e);
    (void)archive_entry_symlink(e);
    (void)archive_entry_hardlink(e);
    (void)archive_entry_uname(e);
    (void)archive_entry_gname(e);
    (void)archive_entry_size(e);
    (void)archive_entry_mtime(e);
    (void)archive_entry_mtime_nsec(e);
    (void)archive_entry_mode(e);
    (void)archive_entry_filetype(e);
    (void)archive_entry_uid(e);
    (void)archive_entry_gid(e);
    (void)archive_entry_nlink(e);
    (void)archive_entry_dev(e);
    (void)archive_entry_ino(e);
    (void)archive_entry_rdev(e);
    (void)archive_entry_xattr_count(e);
    (void)archive_entry_xattr_reset(e);
    (void)archive_entry_acl_count(e, ARCHIVE_ENTRY_ACL_TYPE_ACCESS);
    (void)archive_entry_acl_count(e, ARCHIVE_ENTRY_ACL_TYPE_DEFAULT);
    (void)archive_entry_sparse_count(e);
    (void)archive_entry_fflags(e, &fl, &p);
    meta = archive_entry_mac_metadata(e, &msz);
    (void)meta;
    (void)archive_read_header_position(r);
    (void)archive_read_has_encrypted_entries(r);
    (void)archive_read_format_capabilities(r);
}

static void read_entries(struct archive *r) {
    struct archive_entry *entry = NULL;
    char chunk[1024];
    unsigned i;

    for (i = 0; i < 64; ++i) {
        int rv = archive_read_next_header(r, &entry);
        if (rv == ARCHIVE_EOF)
            break;
        if (rv < ARCHIVE_WARN)
            break;
        inspect_entry(r, entry);
        if ((i & 1) == 0) {
            const void *buf;
            size_t bsz;
            la_int64_t off;
            while (archive_read_data_block(r, &buf, &bsz, &off) == ARCHIVE_OK) {
                if (bsz == 0)
                    break;
            }
        } else {
            la_ssize_t n;
            while ((n = archive_read_data(r, chunk, sizeof(chunk))) > 0)
                ;
            if (n < 0)
                break;
        }
        if ((i % 3) == 2)
            (void)archive_seek_data(r, 0, SEEK_SET);
        (void)archive_read_data_skip(r);
    }
}

int LLVMFuzzerTestOneInput(const uint8_t *data, size_t size) {
    struct archive *r;
    int mode;
    int fmt;

    if (size < 1)
        return 0;

    mode = data[0] % 3;
    fmt = (data[0] / 3) % 3;

    r = archive_read_new();
    if (r == NULL)
        return 0;

    if (fmt == 0) {
        archive_read_support_format_tar(r);
    } else if (fmt == 1) {
        archive_read_support_format_gnutar(r);
    } else {
        archive_read_support_format_all(r);
    }
    archive_read_support_filter_all(r);

    switch ((data[0] >> 1) & 7) {
    case 0:
        archive_read_set_options(r, "tar:compat-2x");
        break;
    case 1:
        archive_read_set_options(r, "tar:hdrcharset=UTF-8");
        break;
    case 2:
        archive_read_set_options(r, "tar:hdrcharset=BINARY");
        break;
    case 3:
        archive_read_set_options(r, "tar:mac-ext");
        break;
    case 4:
        archive_read_set_options(r, "tar:read_concatenated_archives");
        break;
    case 5:
        archive_read_set_format_option(r, "tar", "hdrcharset", "UTF-8");
        break;
    default:
        break;
    }

    if (mode == 0) {
        if (archive_read_open_memory(r, data, size) == ARCHIVE_OK)
            read_entries(r);
        archive_read_free(r);
    } else if (mode == 1) {
        if (archive_read_open_memory2(r, data, size, 512) == ARCHIVE_OK)
            read_entries(r);
        archive_read_free(r);
    } else {
        struct mem *m = (struct mem *)calloc(1, sizeof(*m));
        if (m == NULL) {
            archive_read_free(r);
            return 0;
        }
        m->data = data;
        m->size = size;
        archive_read_set_callback_data(r, m);
        archive_read_set_read_callback(r, mem_read);
        archive_read_set_skip_callback(r, mem_skip);
        archive_read_set_seek_callback(r, mem_seek);
        archive_read_set_close_callback(r, mem_close);
        if (archive_read_open1(r) == ARCHIVE_OK)
            read_entries(r);
        archive_read_free(r);
        free(m);
    }
    return 0;
}
