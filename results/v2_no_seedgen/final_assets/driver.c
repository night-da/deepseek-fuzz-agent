#include <archive.h>
#include <archive_entry.h>
#include <stddef.h>
#include <stdint.h>
#include <string.h>

struct mem_src { const uint8_t *data; size_t size; size_t pos; };

static la_ssize_t rd_cb(struct archive *a, void *cd, const void **buf) {
    struct mem_src *m = (struct mem_src *)cd; size_t rem; (void)a;
    if (m->pos >= m->size) { *buf = NULL; return 0; }
    rem = m->size - m->pos; *buf = m->data + m->pos; m->pos = m->size;
    return (la_ssize_t)rem;
}
static int64_t sk_cb(struct archive *a, void *cd, int64_t req) {
    struct mem_src *m = (struct mem_src *)cd; size_t rem; (void)a;
    if (req < 0) return 0;
    rem = m->size - m->pos;
    if ((uint64_t)req > rem) req = (int64_t)rem;
    m->pos += (size_t)req; return req;
}
static int64_t se_cb(struct archive *a, void *cd, int64_t off, int wh) {
    struct mem_src *m = (struct mem_src *)cd; int64_t base, np; (void)a;
    if (wh == SEEK_SET) base = 0; else if (wh == SEEK_CUR) base = (int64_t)m->pos;
    else if (wh == SEEK_END) base = (int64_t)m->size; else return -1;
    np = base + off;
    if (np < 0 || (uint64_t)np > m->size) return -1;
    m->pos = (size_t)np; return np;
}
static int cl_cb(struct archive *a, void *cd) { (void)a; (void)cd; return ARCHIVE_OK; }

static void inspect(struct archive *r, struct archive_entry *e) {
    void *meta; size_t ms = 0;
    (void)archive_entry_pathname(e); (void)archive_entry_symlink(e);
    (void)archive_entry_hardlink(e); (void)archive_entry_uname(e);
    (void)archive_entry_gname(e); (void)archive_entry_size(e);
    (void)archive_entry_mtime(e); (void)archive_entry_filetype(e);
    (void)archive_entry_xattr_count(e);
    (void)archive_entry_acl_count(e, ARCHIVE_ENTRY_ACL_TYPE_ACCESS);
    (void)archive_entry_acl_count(e, ARCHIVE_ENTRY_ACL_TYPE_DEFAULT);
    (void)archive_entry_sparse_count(e);
    meta = archive_entry_mac_metadata(e, &ms); (void)meta; (void)ms;
    (void)archive_read_header_position(r);
}

static void run(struct archive *r, const uint8_t *data, size_t size, int cb) {
    struct mem_src src; char chunk[1024]; struct archive_entry *e = NULL; unsigned i;
    src.data = data; src.size = size; src.pos = 0;
    if (cb) {
        archive_read_set_read_callback(r, rd_cb);
        archive_read_set_skip_callback(r, sk_cb);
        archive_read_set_seek_callback(r, se_cb);
        archive_read_set_close_callback(r, cl_cb);
        archive_read_set_callback_data(r, &src);
        if (archive_read_open1(r) != ARCHIVE_OK) return;
    } else if (archive_read_open_memory(r, data, size) != ARCHIVE_OK) return;
    for (i = 0; i < 64; ++i) {
        int rr = archive_read_next_header(r, &e);
        if (rr == ARCHIVE_EOF) break;
        if (rr < ARCHIVE_WARN) break;
        if (rr == ARCHIVE_OK || rr == ARCHIVE_WARN) inspect(r, e);
        if ((i & 1) == 0) {
            const void *b = NULL; size_t bs = 0; la_int64_t off = 0; int j;
            for (j = 0; j < 8; ++j) {
                int dr = archive_read_data_block(r, &b, &bs, &off);
                if (dr == ARCHIVE_EOF || dr < ARCHIVE_WARN) break;
            }
            (void)archive_seek_data(r, 0, SEEK_SET);
            (void)archive_read_data(r, chunk, sizeof(chunk));
        } else {
            (void)archive_read_data(r, chunk, sizeof(chunk));
            (void)archive_read_data_skip(r);
        }
    }
    (void)archive_filter_count(r);
    (void)archive_read_has_encrypted_entries(r);
    (void)archive_read_format_capabilities(r);
}

static void octal(char *f, size_t len, unsigned long long v) {
    size_t i; for (i = 0; i < len; ++i) f[i] = '0'; f[len-1] = '\0'; i = len-1;
    while (i > 0 && v > 0) { f[--i] = (char)('0' + (v & 7)); v >>= 3; }
}
static void cksum(unsigned char *h) {
    unsigned long s = 0; size_t i; char t[8]; int k;
    for (i = 0; i < 512; ++i) s += (i >= 148 && i < 156) ? ' ' : h[i];
    t[7] = '\0';
    for (k = 6; k >= 0; --k) { t[k] = (char)('0' + (s & 7)); s >>= 3; }
    memcpy(h + 148, t, 7); h[155] = ' ';
}
static void hdr(unsigned char *h, const char *name, char tf, unsigned long long sz, int gnu) {
    memset(h, 0, 512); strncpy((char *)h, name, 99);
    octal((char *)h + 100, 8, 0644); octal((char *)h + 108, 8, 0);
    octal((char *)h + 116, 8, 0); octal((char *)h + 124, 12, sz);
    octal((char *)h + 136, 12, 0); h[156] = (unsigned char)tf;
    if (gnu) { memcpy(h + 257, "ustar  ", 7); h[264] = '\0'; }
    else { memcpy(h + 257, "ustar", 5); h[262] = '\0'; memcpy(h + 263, "00", 2); }
    cksum(h);
}
static size_t rec(unsigned char *b, size_t bl, size_t cap, const char *k, const char *v) {
    size_t kl = strlen(k), vl = strlen(v), rl, d, t, ll; char lb[24];
    if (bl + kl + vl + 32 > cap) return bl;
    rl = kl + vl + 4; d = 1; t = rl; while (t >= 10) { t /= 10; d++; }
    rl = d + kl + vl + 3; d = 1; t = rl; while (t >= 10) { t /= 10; d++; }
    rl = d + kl + vl + 3; ll = 0;
    { char tmp[24]; size_t tt = rl; int kk = 0;
      do { tmp[kk++] = (char)('0' + (tt % 10)); tt /= 10; } while (tt);
      while (kk > 0) lb[ll++] = tmp[--kk]; }
    memcpy(b + bl, lb, ll); bl += ll; b[bl++] = ' ';
    memcpy(b + bl, k, kl); bl += kl; b[bl++] = '=';
    memcpy(b + bl, v, vl); bl += vl; b[bl++] = '\n'; return bl;
}
static void mkval(char *o, const uint8_t *d, size_t sz, unsigned s) {
    size_t vl = 0, i;
    for (i = 0; i < 8 && (s*8+i) < sz && vl < 40; ++i) {
        unsigned char c = d[s*8+i];
        o[vl++] = (c >= 0x20 && c < 0x7f && c != '\n') ? (char)c : 'A';
    }
    if (vl == 0) { o[0] = 'v'; vl = 1; } o[vl] = '\0';
}

/* base64 of "user::rwx\ngroup::r-x\nother::r--\n" */
#define ACL_B64 "dXNlcjo6cnd4Cmdyb3VwOjp yLXgKb3RoZXI6OnItLS0K"

static size_t build_pax(unsigned char *out, size_t cap, const uint8_t *d, size_t sz, int mode) {
    size_t pos, bl = 0, pad; unsigned char *body = out + 512; unsigned char h[512];
    char val[64]; unsigned k;
    static const char *kb[] = { "path","linkpath","uname","gname","comment",
        "SCHILY.xattr.user.x","LIBARCHIVE.xattr.user.y","mtime","size","uid","gid",
        "atime","ctime","charset" };
    static const char *ks[] = { "GNU.sparse.numblocks","GNU.sparse.offset",
        "GNU.sparse.numbytes","GNU.sparse.size","GNU.sparse.name","GNU.sparse.realsize",
        "GNU.sparse.major","GNU.sparse.minor","GNU.sparse.map" };
    static const char *ka[] = { "SCHILY.fflags","SCHILY.dev","SCHILY.ino","SCHILY.nlink",
        "SUN.holesdata","RHT.security.selinux","LIBARCHIVE.creationtime",
        "LIBARCHIVE.secureflags","LIBARCHIVE.symlinktype","LIBARCHIVE.digest" };
    if (cap < 4096) return 0;
    if (mode == 0) {
        for (k = 0; k < sizeof(kb)/sizeof(kb[0]); ++k) { mkval(val,d,sz,k); bl = rec(body,bl,3500,kb[k],val); }
        bl = rec(body,bl,3500,"hdrcharset","BINARY");
        bl = rec(body,bl,3500,"hdrcharset","ISO-IR 10646 2000 UTF-8");
    } else if (mode == 1) {
        for (k = 0; k < sizeof(ks)/sizeof(ks[0]); ++k) { mkval(val,d,sz,k); bl = rec(body,bl,3500,ks[k],val); }
        bl = rec(body,bl,3500,"GNU.sparse.offset","0");
        bl = rec(body,bl,3500,"GNU.sparse.numbytes","4");
        bl = rec(body,bl,3500,"GNU.sparse.offset","8");
        bl = rec(body,bl,3500,"GNU.sparse.numbytes","4");
        bl = rec(body,bl,3500,"GNU.sparse.map","0,4,8,4");
    } else {
        for (k = 0; k < sizeof(ka)/sizeof(ka[0]); ++k) { mkval(val,d,sz,k); bl = rec(body,bl,3500,ka[k],val); }
        bl = rec(body,bl,3500,"SCHILY.acl.access", ACL_B64);
        bl = rec(body,bl,3500,"SCHILY.acl.default", ACL_B64);
        bl = rec(body,bl,3500,"SCHILY.acl.ace", ACL_B64);
    }
    hdr(h, "PaxHeaders/fuzz", (mode == 2) ? 'g' : 'x', bl, 0);
    memcpy(out, h, 512); pad = (bl + 511) & ~(size_t)511;
    memset(out + 512 + bl, 0, pad - bl); pos = 512 + pad;
    hdr(h, "file.txt", '0', 4, 0); memcpy(out + pos, h, 512); pos += 512;
    memcpy(out + pos, "data", 4); pos += 4; memset(out + pos, 0, 508); pos += 508;
    memset(out + pos, 0, 1024); pos += 1024; return pos;
}
static size_t build_gnu(unsigned char *out, size_t cap) {
    size_t pos = 0; unsigned char h[512]; unsigned t;
    static const char ty[] = { '0','1','2','3','4','5','6','7','D','M','S','V' };
    if (cap < 4096) return 0;
    for (t = 0; t < sizeof(ty); ++t) {
        unsigned long long fs = (ty[t] == '0') ? 4 : 0;
        hdr(h, "gnu_entry", ty[t], fs, 1); memcpy(out + pos, h, 512); pos += 512;
        if (fs) { memcpy(out + pos, "abcd", 4); pos += 4; memset(out + pos, 0, 508); pos += 508; }
    }
    memset(out + pos, 0, 1024); pos += 1024; return pos;
}
static size_t build_sol(unsigned char *out, size_t cap) {
    size_t pos, bl; unsigned char h[512]; const char *acl = "0000644 user::rwx\ngroup::r-x\n";
    if (cap < 4096) return 0;
    bl = strlen(acl); hdr(h, "ACL", 'A', bl, 0); memcpy(out, h, 512); pos = 512;
    memcpy(out + pos, acl, bl); pos += bl;
    { size_t pad = (bl + 511) & ~(size_t)511; memset(out + pos, 0, pad - bl); pos += pad - bl; }
    hdr(h, "file.txt", '0', 4, 0); memcpy(out + pos, h, 512); pos += 512;
    memcpy(out + pos, "data", 4); pos += 4; memset(out + pos, 0, 508); pos += 508;
    memset(out + pos, 0, 1024); pos += 1024; return pos;
}

int LLVMFuzzerTestOneInput(const uint8_t *data, size_t size) {
    struct archive *r; int variant;
    if (size < 1) return 0;
    variant = (int)((size + data[0] + data[size - 1]) % 12);
    if (variant >= 6) {
        unsigned char buf[8192]; size_t n = 0; int s = variant - 6;
        if (s == 0) n = build_pax(buf, sizeof(buf), data, size, 0);
        else if (s == 1) n = build_pax(buf, sizeof(buf), data, size, 1);
        else if (s == 2) n = build_pax(buf, sizeof(buf), data, size, 2);
        else if (s == 3) n = build_gnu(buf, sizeof(buf));
        else if (s == 4) n = build_sol(buf, sizeof(buf));
        else n = build_pax(buf, sizeof(buf), data, size, 0);
        if (n == 0) return 0;
        r = archive_read_new(); if (!r) return 0;
        archive_read_support_format_tar(r); archive_read_support_filter_all(r);
        if (s == 2) archive_read_set_options(r, "tar:hdrcharset=UTF-8");
        run(r, buf, n, 0); archive_read_free(r); return 0;
    }
    r = archive_read_new(); if (!r) return 0;
    switch (variant) {
    case 0: archive_read_support_format_tar(r); archive_read_support_filter_none(r); break;
    case 1: archive_read_support_format_tar(r); archive_read_support_filter_all(r);
            archive_read_set_options(r, "tar:hdrcharset=UTF-8"); break;
    case 2: archive_read_support_format_gnutar(r); archive_read_support_filter_all(r);
            archive_read_set_options(r, "tar:mac-ext"); break;
    case 3: archive_read_support_format_all(r); archive_read_support_filter_all(r);
            archive_read_set_options(r, "tar:read_concatenated_archives"); break;
    case 4: archive_read_support_format_tar(r); archive_read_support_filter_all(r);
            archive_read_set_options(r, "tar:compat-2x"); break;
    default: archive_read_support_format_all(r); archive_read_support_filter_all(r); break;
    }
    run(r, data, size, variant >= 3);
    archive_read_free(r);
    return 0;
}
