#include <archive.h>
#include <archive_entry.h>
#include <stddef.h>
#include <stdint.h>
#include <stdlib.h>
#include <string.h>

/* ------------------------------------------------------------------ */
/* In-memory client data for custom callbacks.                        */
/* ------------------------------------------------------------------ */
struct memdata {
    const uint8_t *buf;
    size_t size;
    size_t pos;
    int skip_mode;   /* 0: real skip, 1: skip returns 0, 2: skip returns -1 */
    int seek_mode;   /* 0: real seek, 1: seek fails */
};

static la_ssize_t cb_read(struct archive *a, void *cd, const void **buff) {
    struct memdata *m = (struct memdata *)cd;
    size_t avail;
    (void)a;
    if (m == NULL) {
        *buff = NULL;
        return 0;
    }
    if (m->pos >= m->size) {
        *buff = NULL;
        return 0;
    }
    avail = m->size - m->pos;
    if (avail > 4096)
        avail = 4096;
    *buff = m->buf + m->pos;
    m->pos += avail;
    return (la_ssize_t)avail;
}

static la_int64_t cb_skip(struct archive *a, void *cd, la_int64_t request) {
    struct memdata *m = (struct memdata *)cd;
    size_t avail;
    (void)a;
    if (m == NULL)
        return 0;
    if (m->skip_mode == 1)
        return 0;
    if (m->skip_mode == 2)
        return -1;
    if (request < 0)
        return 0;
    avail = m->size - m->pos;
    if ((size_t)request > avail)
        request = (la_int64_t)avail;
    m->pos += (size_t)request;
    return request;
}

static la_int64_t cb_seek(struct archive *a, void *cd, la_int64_t offset, int whence) {
    struct memdata *m = (struct memdata *)cd;
    la_int64_t base;
    (void)a;
    if (m == NULL)
        return -1;
    if (m->seek_mode == 1)
        return -1;
    switch (whence) {
    case SEEK_SET: base = 0; break;
    case SEEK_CUR: base = (la_int64_t)m->pos; break;
    case SEEK_END: base = (la_int64_t)m->size; break;
    default: return -1;
    }
    base += offset;
    if (base < 0 || (size_t)base > m->size)
        return -1;
    m->pos = (size_t)base;
    return base;
}

static int cb_close(struct archive *a, void *cd) {
    (void)a; (void)cd;
    return ARCHIVE_OK;
}

static int cb_open(struct archive *a, void *cd) {
    (void)a; (void)cd;
    return ARCHIVE_OK;
}

static int cb_switch(struct archive *a, void *cd1, void *cd2) {
    (void)a; (void)cd1; (void)cd2;
    return ARCHIVE_OK;
}

/* ------------------------------------------------------------------ */
/* Lightweight hash over the input (does not consume bytes).          */
/* ------------------------------------------------------------------ */
static uint32_t hash_input(const uint8_t *data, size_t size) {
    uint32_t h = 2166136261u;
    size_t i;
    for (i = 0; i < size; ++i) {
        h ^= data[i];
        h *= 16777619u;
    }
    h ^= (uint32_t)size * 2654435761u;
    return h;
}

static void inspect_entry(struct archive *reader, struct archive_entry *entry) {
    const char *p;
    const void *meta;
    size_t meta_sz = 0;
    int n;

    p = archive_entry_pathname(entry);
    (void)p;
    p = archive_entry_pathname_utf8(entry);
    (void)p;
    p = archive_entry_symlink(entry);
    (void)p;
    p = archive_entry_hardlink(entry);
    (void)p;
    p = archive_entry_uname(entry);
    (void)p;
    p = archive_entry_gname(entry);
    (void)p;
    (void)archive_entry_size(entry);
    (void)archive_entry_size_is_set(entry);
    (void)archive_entry_mtime(entry);
    (void)archive_entry_mtime_nsec(entry);
    (void)archive_entry_atime(entry);
    (void)archive_entry_ctime(entry);
    (void)archive_entry_birthtime(entry);
    (void)archive_entry_mode(entry);
    (void)archive_entry_filetype(entry);
    (void)archive_entry_uid(entry);
    (void)archive_entry_gid(entry);
    (void)archive_entry_dev(entry);
    (void)archive_entry_ino(entry);
    (void)archive_entry_nlink(entry);
    (void)archive_entry_rdev(entry);
    (void)archive_entry_rdevmajor(entry);
    (void)archive_entry_rdevminor(entry);
    (void)archive_entry_symlink_type(entry);
    {
        unsigned long fflags_set = 0, fflags_clear = 0;
        (void)archive_entry_fflags(entry, &fflags_set, &fflags_clear);
    }
    (void)archive_entry_strmode(entry);

    n = archive_entry_xattr_count(entry);
    if (n > 0) {
        const char *name = NULL;
        const void *value = NULL;
        size_t vsize = 0;
        int i;
        for (i = 0; i < n && i < 8; ++i) {
            if (archive_entry_xattr_next(entry, &name, &value, &vsize) != ARCHIVE_OK)
                break;
        }
    }
    n = archive_entry_acl_count(entry, ARCHIVE_ENTRY_ACL_TYPE_ACCESS);
    if (n > 0) {
        int type = 0, permset = 0, tag = 0, qual = 0;
        const char *name = NULL;
        int i;
        for (i = 0; i < n && i < 8; ++i) {
            if (archive_entry_acl_next(entry, ARCHIVE_ENTRY_ACL_TYPE_ACCESS,
                    &type, &permset, &tag, &qual, &name) != ARCHIVE_OK)
                break;
        }
    }
    n = archive_entry_acl_count(entry, ARCHIVE_ENTRY_ACL_TYPE_DEFAULT);
    (void)n;
    n = archive_entry_acl_count(entry, ARCHIVE_ENTRY_ACL_TYPE_NFS4);
    if (n > 0) {
        int type = 0, permset = 0, tag = 0, qual = 0;
        const char *name = NULL;
        int i;
        for (i = 0; i < n && i < 8; ++i) {
            if (archive_entry_acl_next(entry, ARCHIVE_ENTRY_ACL_TYPE_NFS4,
                    &type, &permset, &tag, &qual, &name) != ARCHIVE_OK)
                break;
        }
    }
    n = archive_entry_sparse_count(entry);
    if (n > 0) {
        la_int64_t off = 0, len = 0;
        int i;
        for (i = 0; i < n && i < 8; ++i) {
            if (archive_entry_sparse_next(entry, &off, &len) != ARCHIVE_OK)
                break;
        }
    }
    meta = archive_entry_mac_metadata(entry, &meta_sz);
    (void)meta;
    (void)meta_sz;
}

static void read_body(struct archive *reader, int mode) {
    char chunk[1024];
    int i;
    if (mode == 0) {
        for (i = 0; i < 8; ++i) {
            la_ssize_t r = archive_read_data(reader, chunk, sizeof(chunk));
            if (r <= 0)
                break;
        }
    } else if (mode == 1) {
        const void *buff = NULL;
        size_t sz = 0;
        la_int64_t off = 0;
        for (i = 0; i < 8; ++i) {
            int r = archive_read_data_block(reader, &buff, &sz, &off);
            if (r != ARCHIVE_OK)
                break;
        }
    } else if (mode == 2) {
        (void)archive_seek_data(reader, 0, SEEK_SET);
        (void)archive_read_data(reader, chunk, sizeof(chunk));
        (void)archive_seek_data(reader, 1, SEEK_CUR);
        (void)archive_seek_data(reader, -1, SEEK_END);
        (void)archive_read_data(reader, chunk, sizeof(chunk));
    } else if (mode == 3) {
        (void)archive_read_data(reader, chunk, 1);
        (void)archive_read_data_skip(reader);
    } else {
        /* no body read at all */
    }
}

static void run_session(const uint8_t *data, size_t size, uint32_t h) {
    struct archive *reader;
    struct archive_entry *entry = NULL;
    struct memdata m;
    int use_cb = (int)((h >> 3) & 1);
    int fmt_all = (int)((h >> 4) & 1);
    int body_mode = (int)((h >> 5) & 3);
    int opt_mode = (int)((h >> 7) & 7);
    int i;

    reader = archive_read_new();
    if (reader == NULL)
        return;

    if (fmt_all) {
        archive_read_support_format_all(reader);
    } else {
        archive_read_support_format_tar(reader);
        if ((h >> 9) & 1)
            archive_read_support_format_gnutar(reader);
    }
    archive_read_support_filter_all(reader);

    switch (opt_mode) {
    case 1:
        archive_read_set_options(reader, "tar:compat-2x");
        break;
    case 2:
        archive_read_set_options(reader, "tar:hdrcharset=UTF-8");
        break;
    case 3:
        archive_read_set_options(reader, "tar:hdrcharset=BINARY");
        break;
    case 4:
        archive_read_set_options(reader, "tar:mac-ext");
        break;
    case 5:
        archive_read_set_options(reader, "read_concatenated_archives");
        break;
    case 6:
        archive_read_set_format_option(reader, "tar", "hdrcharset", "UTF-8");
        archive_read_set_option(reader, "tar", "mac-ext", "1");
        break;
    case 7:
        archive_read_set_options(reader, "tar:compat-2x,read_concatenated_archives");
        break;
    default:
        break;
    }

    if (use_cb) {
        m.buf = data;
        m.size = size;
        m.pos = 0;
        m.skip_mode = (int)((h >> 10) & 3);
        m.seek_mode = (int)((h >> 12) & 1);
        (void)archive_read_set_seek_callback(reader, cb_seek);
        (void)archive_read_set_switch_callback(reader, cb_switch);
        if (archive_read_open2(reader, &m, cb_open, cb_read, cb_skip, cb_close) != ARCHIVE_OK) {
            archive_read_free(reader);
            return;
        }
    } else {
        if ((h >> 13) & 1) {
            if (archive_read_open_memory2(reader, data, size, 512) != ARCHIVE_OK) {
                archive_read_free(reader);
                return;
            }
        } else {
            if (archive_read_open_memory(reader, data, size) != ARCHIVE_OK) {
                archive_read_free(reader);
                return;
            }
        }
    }

    (void)archive_read_format_capabilities(reader);
    (void)archive_read_has_encrypted_entries(reader);
    (void)archive_read_extract_set_skip_file(reader, 0, 0);

    for (i = 0; i < 24; ++i) {
        int r = archive_read_next_header(reader, &entry);
        if (r == ARCHIVE_EOF)
            break;
        if (r < ARCHIVE_WARN)
            break;
        (void)archive_read_header_position(reader);
        inspect_entry(reader, entry);
        read_body(reader, body_mode);
    }

    {
        int nf = archive_filter_count(reader);
        int j;
        for (j = 0; j < nf && j < 4; ++j) {
            (void)archive_filter_bytes(reader, j);
            (void)archive_filter_code(reader, j);
            (void)archive_filter_name(reader, j);
        }
    }

    archive_read_close(reader);
    archive_read_free(reader);
}

/* Second session: exercise the callback-data list APIs and open1(). */
static void run_callback_list_session(const uint8_t *data, size_t size, uint32_t h) {
    struct archive *reader;
    struct archive_entry *entry = NULL;
    struct memdata m1, m2;
    int i;

    reader = archive_read_new();
    if (reader == NULL)
        return;
    archive_read_support_format_tar(reader);
    archive_read_support_filter_all(reader);

    m1.buf = data; m1.size = size; m1.pos = 0; m1.skip_mode = 0; m1.seek_mode = 0;
    m2.buf = data; m2.size = size; m2.pos = 0; m2.skip_mode = 0; m2.seek_mode = 0;

    (void)archive_read_set_read_callback(reader, cb_read);
    (void)archive_read_set_skip_callback(reader, cb_skip);
    (void)archive_read_set_seek_callback(reader, cb_seek);
    (void)archive_read_set_close_callback(reader, cb_close);
    (void)archive_read_set_switch_callback(reader, cb_switch);

    switch ((h >> 3) & 3) {
    case 0:
        (void)archive_read_set_callback_data(reader, &m1);
        break;
    case 1:
        (void)archive_read_set_callback_data2(reader, &m1, 2);
        (void)archive_read_add_callback_data(reader, &m2, 1);
        break;
    case 2:
        (void)archive_read_append_callback_data(reader, &m1);
        (void)archive_read_append_callback_data(reader, &m2);
        break;
    default:
        (void)archive_read_prepend_callback_data(reader, &m1);
        (void)archive_read_prepend_callback_data(reader, &m2);
        break;
    }

    if (archive_read_open1(reader) != ARCHIVE_OK) {
        archive_read_free(reader);
        return;
    }

    for (i = 0; i < 8; ++i) {
        int r = archive_read_next_header(reader, &entry);
        if (r == ARCHIVE_EOF || r < ARCHIVE_WARN)
            break;
        inspect_entry(reader, entry);
        (void)archive_read_data_skip(reader);
    }
    archive_read_close(reader);
    archive_read_free(reader);
}

int LLVMFuzzerTestOneInput(const uint8_t *data, size_t size) {
    uint32_t h;
    if (size == 0)
        return 0;
    h = hash_input(data, size);
    run_session(data, size, h);
    if ((h >> 14) & 1)
        run_callback_list_session(data, size, h);
    return 0;
}
