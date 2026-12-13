#include <archive.h>
#include <archive_entry.h>
#include <stddef.h>
#include <stdint.h>
#include <string.h>

/* Deterministic PRNG (xorshift32) so behavior is reproducible per input. */
static uint32_t prng_next(uint32_t *s) {
    uint32_t x = *s ? *s : 0x9e3779b9u;
    x ^= x << 13; x ^= x >> 17; x ^= x << 5;
    *s = x;
    return x;
}

/* Callback client data: must outlive archive_read_free(). */
struct cb_data {
    const uint8_t *buf;
    size_t size;
    size_t pos;
    int do_skip;
    int do_seek;
    int do_switch;
};

static la_ssize_t cb_read(struct archive *a, void *cd, const void **out) {
    struct cb_data *c = (struct cb_data *)cd;
    (void)a;
    if (c->pos >= c->size) { *out = NULL; return 0; }
    size_t n = c->size - c->pos;
    if (n > 4096) n = 4096;
    *out = c->buf + c->pos;
    c->pos += n;
    return (la_ssize_t)n;
}

static la_int64_t cb_skip(struct archive *a, void *cd, la_int64_t req) {
    struct cb_data *c = (struct cb_data *)cd;
    (void)a;
    if (req < 0) return 0;
    size_t r = (size_t)req;
    if (r > c->size - c->pos) r = c->size - c->pos;
    c->pos += r;
    return (la_int64_t)r;
}

static la_int64_t cb_seek(struct archive *a, void *cd, la_int64_t off, int whence) {
    struct cb_data *c = (struct cb_data *)cd;
    (void)a;
    la_int64_t base = 0;
    if (whence == SEEK_CUR) base = (la_int64_t)c->pos;
    else if (whence == SEEK_END) base = (la_int64_t)c->size;
    else if (whence != SEEK_SET) return -1;
    la_int64_t np = base + off;
    if (np < 0 || (size_t)np > c->size) return -1;
    c->pos = (size_t)np;
    return np;
}

static int cb_close(struct archive *a, void *cd) { (void)a; (void)cd; return ARCHIVE_OK; }

static void inspect_entry(struct archive_entry *e) {
    if (e == NULL) return;
    (void)archive_entry_pathname(e);
    (void)archive_entry_symlink(e);
    (void)archive_entry_hardlink(e);
    (void)archive_entry_uname(e);
    (void)archive_entry_gname(e);
    (void)archive_entry_size(e);
    (void)archive_entry_mtime(e);
    (void)archive_entry_filetype(e);
    (void)archive_entry_mode(e);
    (void)archive_entry_uid(e);
    (void)archive_entry_gid(e);
    (void)archive_entry_xattr_count(e);
    (void)archive_entry_acl_count(e, ARCHIVE_ENTRY_ACL_TYPE_ACCESS);
    (void)archive_entry_sparse_count(e);
    const void *meta = NULL;
    size_t meta_sz = 0;
    (void)archive_entry_mac_metadata(e, &meta_sz);
    (void)meta;
}

static void drain_data(struct archive *a, uint32_t *seed) {
    char chunk[256];
    unsigned mode = prng_next(seed) % 3;
    if (mode == 0) {
        for (int i = 0; i < 8; ++i) {
            la_ssize_t r = archive_read_data(a, chunk, sizeof(chunk));
            if (r <= 0) break;
        }
    } else if (mode == 1) {
        const void *blk = NULL;
        size_t bsz = 0;
        la_int64_t off = 0;
        for (int i = 0; i < 8; ++i) {
            if (archive_read_data_block(a, &blk, &bsz, &off) != ARCHIVE_OK) break;
        }
    } else {
        if ((prng_next(seed) & 1) && archive_seek_data(a, 0, SEEK_SET) < 0) {
            /* ignore */
        }
        (void)archive_read_data_skip(a);
    }
}

int LLVMFuzzerTestOneInput(const uint8_t *data, size_t size) {
    if (size == 0) return 0;
    uint32_t seed = 0x12345678u ^ (uint32_t)size;
    for (size_t i = 0; i < size && i < 16; ++i) seed = seed * 131u + data[i];

    struct archive *a = archive_read_new();
    if (a == NULL) return 0;

    unsigned fmt = prng_next(&seed) % 3;
    if (fmt == 0) archive_read_support_format_tar(a);
    else if (fmt == 1) archive_read_support_format_gnutar(a);
    else archive_read_support_format_all(a);
    archive_read_support_filter_all(a);

    /* Vary options. */
    unsigned opt = prng_next(&seed) % 6;
    switch (opt) {
    case 0: archive_read_set_format_option(a, "tar", "compat-2x", "1"); break;
    case 1: archive_read_set_format_option(a, "tar", "hdrcharset", "UTF-8"); break;
    case 2: archive_read_set_format_option(a, "tar", "hdrcharset", "BINARY"); break;
    case 3: archive_read_set_format_option(a, "tar", "mac-ext", "1"); break;
    case 4: archive_read_set_format_option(a, "tar", "read_concatenated_archives", "1"); break;
    default: archive_read_set_options(a, "tar:compat-2x"); break;
    }

    struct cb_data cd;
    memset(&cd, 0, sizeof(cd));
    cd.buf = data; cd.size = size;
    cd.do_skip = (prng_next(&seed) & 1) != 0;
    cd.do_seek = (prng_next(&seed) & 1) != 0;
    cd.do_switch = (prng_next(&seed) & 1) != 0;

    unsigned open_mode = prng_next(&seed) % 3;
    int opened = 0;
    if (open_mode == 0) {
        opened = (archive_read_open_memory(a, data, size) == ARCHIVE_OK);
    } else if (open_mode == 1) {
        size_t rs = 1 + (prng_next(&seed) % 4096);
        opened = (archive_read_open_memory2(a, data, size, rs) == ARCHIVE_OK);
    } else {
        archive_read_set_callback_data(a, &cd);
        archive_read_set_read_callback(a, cb_read);
        if (cd.do_skip) archive_read_set_skip_callback(a, cb_skip);
        if (cd.do_seek) archive_read_set_seek_callback(a, cb_seek);
        if (cd.do_switch) archive_read_set_switch_callback(a, cb_seek);
        archive_read_set_close_callback(a, cb_close);
        opened = (archive_read_open1(a) == ARCHIVE_OK);
    }

    if (opened) {
        struct archive_entry *entry = NULL;
        for (unsigned i = 0; i < 64; ++i) {
            int r = archive_read_next_header(a, &entry);
            if (r != ARCHIVE_OK) break;
            inspect_entry(entry);
            (void)archive_read_header_position(a);
            (void)archive_read_has_encrypted_entries(a);
            (void)archive_read_format_capabilities(a);
            int fc = archive_filter_count(a);
            for (int f = 0; f < fc && f < 4; ++f) {
                (void)archive_filter_bytes(a, f);
                (void)archive_filter_code(a, f);
                (void)archive_filter_name(a, f);
            }
            drain_data(a, &seed);
        }
    }

    archive_read_close(a);
    archive_read_free(a);
    return 0;
}
