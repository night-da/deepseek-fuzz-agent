#include <archive.h>
#include <archive_entry.h>
#include <stddef.h>
#include <stdint.h>
#include <string.h>

struct cb_ctx {
    const uint8_t *data;
    size_t size;
    size_t pos;
};

static la_ssize_t cb_read(struct archive *a, void *cd, const void **buf) {
    struct cb_ctx *c = (struct cb_ctx *)cd;
    (void)a;
    if (c->pos >= c->size) {
        *buf = NULL;
        return 0;
    }
    size_t n = c->size - c->pos;
    if (n > 4096) n = 4096;
    *buf = c->data + c->pos;
    c->pos += n;
    return (la_ssize_t)n;
}

static la_int64_t cb_skip(struct archive *a, void *cd, la_int64_t req) {
    struct cb_ctx *c = (struct cb_ctx *)cd;
    (void)a;
    if (req < 0) return 0;
    size_t r = (size_t)req;
    if (r > c->size - c->pos) r = c->size - c->pos;
    c->pos += r;
    return (la_int64_t)r;
}

static la_int64_t cb_seek(struct archive *a, void *cd, la_int64_t off, int whence) {
    struct cb_ctx *c = (struct cb_ctx *)cd;
    (void)a;
    la_int64_t base = 0;
    if (whence == SEEK_CUR) base = (la_int64_t)c->pos;
    else if (whence == SEEK_END) base = (la_int64_t)c->size;
    else if (whence != SEEK_SET) return ARCHIVE_FATAL;
    la_int64_t np = base + off;
    if (np < 0 || (size_t)np > c->size) return ARCHIVE_FATAL;
    c->pos = (size_t)np;
    return np;
}

static int cb_close(struct archive *a, void *cd) {
    (void)a; (void)cd;
    return ARCHIVE_OK;
}

static void inspect_entry(struct archive *r, struct archive_entry *e) {
    (void)archive_entry_pathname(e);
    (void)archive_entry_symlink(e);
    (void)archive_entry_hardlink(e);
    (void)archive_entry_uname(e);
    (void)archive_entry_gname(e);
    (void)archive_entry_size(e);
    (void)archive_entry_mtime(e);
    (void)archive_entry_filetype(e);
    (void)archive_entry_mode(e);
    (void)archive_entry_xattr_count(e);
    (void)archive_entry_acl_count(e, ARCHIVE_ENTRY_ACL_TYPE_ACCESS);
    (void)archive_entry_sparse_count(e);
    const void *meta = NULL;
    size_t meta_sz = 0;
    (void)archive_entry_mac_metadata(e, &meta_sz);
    (void)meta;
    (void)archive_read_header_position(r);
    (void)archive_read_has_encrypted_entries(r);
    (void)archive_read_format_capabilities(r);
    int nf = archive_filter_count(r);
    for (int i = 0; i < nf && i < 4; ++i) {
        (void)archive_filter_bytes(r, i);
        (void)archive_filter_code(r, i);
        (void)archive_filter_name(r, i);
    }
}

static void drain(struct archive *r, struct archive_entry *e, unsigned mode) {
    char buf[1024];
    if (mode & 1) {
        for (int i = 0; i < 8; ++i) {
            la_ssize_t n = archive_read_data(r, buf, sizeof(buf));
            if (n <= 0) break;
        }
    }
    if (mode & 2) {
        const void *blk = NULL;
        size_t sz = 0;
        la_int64_t off = 0;
        for (int i = 0; i < 8; ++i) {
            if (archive_read_data_block(r, &blk, &sz, &off) != ARCHIVE_OK) break;
        }
    }
    if (mode & 4) {
        (void)archive_seek_data(r, 0, SEEK_SET);
        (void)archive_seek_data(r, 0, SEEK_CUR);
        (void)archive_seek_data(r, 0, SEEK_END);
    }
    (void)e;
}

static void run_reader(struct archive *r, unsigned mode) {
    struct archive_entry *e = NULL;
    for (unsigned i = 0; i < 64; ++i) {
        int rc = archive_read_next_header(r, &e);
        if (rc == ARCHIVE_EOF) break;
        if (rc < ARCHIVE_WARN) break;
        if (e != NULL) inspect_entry(r, e);
        if (e != NULL) drain(r, e, mode);
        if (mode & 8) {
            if (archive_read_data_skip(r) < ARCHIVE_WARN) break;
        }
    }
}

static void try_config(const uint8_t *data, size_t size, unsigned cfg) {
    struct archive *r = archive_read_new();
    if (r == NULL) return;

    if (cfg & 1) archive_read_support_format_tar(r);
    else archive_read_support_format_all(r);
    archive_read_support_filter_all(r);

    if (cfg & 2) {
        archive_read_set_options(r, "tar:compat-2x");
        archive_read_set_format_option(r, "tar", "hdrcharset", "UTF-8");
        archive_read_set_format_option(r, "tar", "mac-ext", "1");
        archive_read_set_format_option(r, "tar", "read_concatenated_archives", "1");
    }

    int opened = 0;
    if (cfg & 4) {
        struct cb_ctx ctx;
        ctx.data = data; ctx.size = size; ctx.pos = 0;
        archive_read_set_read_callback(r, cb_read);
        archive_read_set_skip_callback(r, cb_skip);
        archive_read_set_seek_callback(r, cb_seek);
        archive_read_set_close_callback(r, cb_close);
        archive_read_set_callback_data(r, &ctx);
        if (archive_read_open1(r) == ARCHIVE_OK) {
            opened = 1;
            run_reader(r, cfg >> 4);
        }
        archive_read_close(r);
        archive_read_free(r);
        return;
    } else if (cfg & 8) {
        size_t bs = 1 + (size % 512);
        if (archive_read_open_memory2(r, data, size, bs) == ARCHIVE_OK) opened = 1;
    } else {
        if (archive_read_open_memory(r, data, size) == ARCHIVE_OK) opened = 1;
    }

    if (opened) {
        run_reader(r, cfg >> 4);
        archive_read_close(r);
    }
    archive_read_free(r);
}

int LLVMFuzzerTestOneInput(const uint8_t *data, size_t size) {
    if (size == 0) return 0;
    unsigned sel = data[0];
    unsigned cfg = sel & 0x0F;
    cfg |= ((sel >> 4) & 0x0F) << 4;
    try_config(data, size, cfg);
    try_config(data, size, (cfg ^ 0x0F) | 0x10);
    return 0;
}
