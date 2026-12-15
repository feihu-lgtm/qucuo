import json, os, glob, math, re
from collections import Counter, defaultdict
from PIL import Image

GALLERY_DIR = "/Users/sagev/Documents/速创画廊/趣措"
INDEX_JSON = "/Users/sagev/Documents/速创画廊/index.json"
SCRATCH = "/Users/sagev/Library/Application Support/orca/agy-sessions/6f09349d59c4a85da176313961d45abd/brain/a0071c84-d221-4780-b17b-d8a1e47c30af/scratch"
BASELINE_JSON = os.path.join(SCRATCH, "r0xBaseline.json")
APPROVED_PNG = "/Users/sagev/.orca/bots/bubblebro/memory/portrait-template-approved-20261202.png"
APPROVED_TXT = "/Users/sagev/.orca/bots/bubblebro/memory/portrait-template-approved-20261202.txt"

# 1. Load prompts from index.json + r0xBaseline.json + approved txt
prompts_by_bn = {}

if os.path.exists(INDEX_JSON):
    idx = json.load(open(INDEX_JSON, "r", encoding="utf-8"))
    for row in idx:
        f = row.get("file", "")
        p = row.get("prompt", "")
        if f and p:
            bn = os.path.basename(f)
            prompts_by_bn[bn] = p

if os.path.exists(BASELINE_JSON):
    bl = json.load(open(BASELINE_JSON, "r", encoding="utf-8"))
    for item in bl.get("historicalOriginals", []):
        fn = item.get("outputFile")
        pr = item.get("prompt") or item.get("rawPrompt") or ""
        if fn and pr:
            prompts_by_bn[fn] = pr

if os.path.exists(APPROVED_TXT):
    prompts_by_bn[os.path.basename(APPROVED_PNG)] = open(APPROVED_TXT, "r", encoding="utf-8").read()

def classify_file(bn):
    if bn == "portrait-template-approved-20261202.png":
        return "01_golden_approved_1202"
    if "qucuo-R01-1999-" in bn or any(f"-R0{i}." in bn for i in range(2, 10)) or "-R10." in bn or "-元朵朵." in bn:
        return "01_wave1_R01_R10"
    if "qucuo-1999-assets-20261127" in bn:
        return "02_wave2_R11_A_F_C"
    if "qucuo-R01-20261127" in bn:
        return "00_pre_ref_discarded"
    if "20261128" in bn or "claude-R01" in bn:
        return "03_1128_ai_trio_snow"
    if "20261202" in bn or "20261203" in bn or "20261204" in bn:
        return "04_1202_1204_post_lock"
    if "20261205" in bn:
        return "05_1205_cool_chain_tests"
    if "20261207" in bn or "20261208" in bn:
        return "06_1207_1208_outlaw_chef_comp"
    if "20261209" in bn or "20261212" in bn:
        return "07_1209_1212_cg_yuwei_duoduo"
    if "苏酥_r0x" in bn:
        return "08_1215_susu_v1_v4"
    if "maoer" in bn or "猫儿姑娘" in bn:
        return "08_1214_maoer"
    if "苏唐" in bn:
        return "08_1214_sutang"
    if "梅朵" in bn or "centaur" in bn:
        return "08_1214_meiduo_centaur"
    if "roadmap" in bn or "comic" in bn or "Discord图" in bn:
        return "99_non_portrait_misc"
    return "09_other_portraits"

def rgb_to_hsv(r, g, b):
    rf, gf, bf = r / 255.0, g / 255.0, b / 255.0
    mx = max(rf, gf, bf)
    mn = min(rf, gf, bf)
    df = mx - mn
    if df == 0:
        h = 0.0
    elif mx == rf:
        h = (60.0 * ((gf - bf) / df) + 360.0) % 360.0
    elif mx == gf:
        h = (60.0 * ((bf - rf) / df) + 120.0) % 360.0
    else:
        h = (60.0 * ((rf - gf) / df) + 240.0) % 360.0
    s = 0.0 if mx == 0 else df / mx
    v = mx
    return h, s, v

def analyze_image(path):
    im = Image.open(path).convert("RGB")
    orig_w, orig_h = im.size
    size = 192
    small = im.resize((size, size), Image.Resampling.BILINEAR)
    px = list(small.getdata())

    total = len(px)
    bg_cnt = 0
    fg_s = []
    fg_v = []
    fg_r = []
    fg_g = []
    fg_b = []
    hue_bins = [0] * 12
    sin_sum = 0.0
    cos_sum = 0.0
    colored_cnt = 0
    warm_cnt = 0
    cool_cnt = 0
    mud_cnt = 0
    s_high = 0
    s_mid = 0
    s_low = 0
    qcolors = set()

    is_fg = [False] * total
    for i, (r, g, b) in enumerate(px):
        if max(r, g, b) <= 26:
            bg_cnt += 1
            continue
        is_fg[i] = True
        h, s, v = rgb_to_hsv(r, g, b)
        fg_s.append(s)
        fg_v.append(v)
        fg_r.append(r)
        fg_g.append(g)
        fg_b.append(b)
        qcolors.add((r >> 3, g >> 3, b >> 3))
        if s > 0.65: s_high += 1
        elif s >= 0.20: s_mid += 1
        else: s_low += 1
        if 0.12 < v < 0.30 and s < 0.25:
            mud_cnt += 1
        if s >= 0.15 and v >= 0.15:
            colored_cnt += 1
            bidx = int(h // 30.0) % 12
            hue_bins[bidx] += 1
            rad = math.radians(h)
            sin_sum += math.sin(rad)
            cos_sum += math.cos(rad)
            if h >= 330 or h < 60:
                warm_cnt += 1
            elif 150 <= h < 270:
                cool_cnt += 1

    fg_cnt = total - bg_cnt
    if fg_cnt == 0:
        return None

    # Flat plane & edge density on foreground
    flat_cnt = 0
    edge_cnt = 0
    grad_sum = 0.0
    grad_cnt = 0
    for y in range(size - 1):
        row = y * size
        for x in range(size - 1):
            idx = row + x
            if not is_fg[idx]:
                continue
            r0, g0, b0 = px[idx]
            r1, g1, b1 = px[idx + 1]
            r2, g2, b2 = px[idx + size]
            d1 = abs(r0 - r1) + abs(g0 - g1) + abs(b0 - b1)
            d2 = abs(r0 - r2) + abs(g0 - g2) + abs(b0 - b2)
            d = (d1 + d2) * 0.5 / 3.0
            grad_sum += d
            grad_cnt += 1
            if d < 5.0:
                flat_cnt += 1
            if d > 22.0:
                edge_cnt += 1

    fg_s.sort()
    fg_v.sort()
    def pct(arr, p):
        return arr[min(len(arr) - 1, int(len(arr) * p))]
    s_mean = sum(fg_s) / fg_cnt
    v_mean = sum(fg_v) / fg_cnt
    s_std = math.sqrt(sum((x - s_mean) ** 2 for x in fg_s) / fg_cnt)
    v_std = math.sqrt(sum((x - v_mean) ** 2 for x in fg_v) / fg_cnt)

    # Hue entropy & circular variance
    if colored_cnt > 0:
        probs = [c / colored_cnt for c in hue_bins if c > 0]
        hue_ent = -sum(p * math.log2(p) for p in probs) / math.log2(12)
        active_bins = sum(1 for c in hue_bins if c / colored_cnt >= 0.03)
        R_len = math.hypot(sin_sum, cos_sum) / colored_cnt
        hue_contrast = 1.0 - R_len
        warm_cool_bal = min(warm_cnt, cool_cnt) / (warm_cnt + cool_cnt + 1e-6)
        cool_ratio = cool_cnt / colored_cnt
    else:
        hue_ent = 0.0
        active_bins = 0
        hue_contrast = 0.0
        warm_cool_bal = 0.0
        cool_ratio = 0.0

    # Check if 3x3 grid (black gutters at 1/3 and 2/3)
    g1 = size // 3
    g2 = (2 * size) // 3
    gutter_blacks = 0
    gutter_total = 0
    for i in range(size):
        for gx in (g1 - 1, g1, g2 - 1, g2):
            gutter_total += 2
            if not is_fg[i * size + gx]: gutter_blacks += 1
            if not is_fg[gx * size + i]: gutter_blacks += 1
    is_grid = (gutter_blacks / gutter_total) > 0.75

    # Inter-cell color diversity if grid
    cell_div = 0.0
    if is_grid:
        cell_means = []
        step = size // 3
        for cy in range(3):
            for cx in range(3):
                rs = gs = bs = cnt = 0
                for y in range(cy * step + 4, (cy + 1) * step - 4):
                    for x in range(cx * step + 4, (cx + 1) * step - 4):
                        idx = y * size + x
                        if is_fg[idx]:
                            r, g, b = px[idx]
                            rs += r; gs += g; bs += b; cnt += 1
                if cnt > 0:
                    cell_means.append((rs / cnt, gs / cnt, bs / cnt))
        if len(cell_means) >= 2:
            mr = sum(c[0] for c in cell_means) / len(cell_means)
            mg = sum(c[1] for c in cell_means) / len(cell_means)
            mb = sum(c[2] for c in cell_means) / len(cell_means)
            cell_div = math.sqrt(sum((c[0]-mr)**2 + (c[1]-mg)**2 + (c[2]-mb)**2 for c in cell_means) / len(cell_means))

    return {
        "w": orig_w, "h": orig_h,
        "is_square": orig_w == orig_h,
        "is_grid": is_grid,
        "bg_black": round(bg_cnt / total, 4),
        "fg_ratio": round(fg_cnt / total, 4),
        "S_mean": round(s_mean, 4),
        "S_med": round(pct(fg_s, 0.5), 4),
        "S_p90": round(pct(fg_s, 0.9), 4),
        "S_std": round(s_std, 4),
        "S_high": round(s_high / fg_cnt, 4),
        "S_mid": round(s_mid / fg_cnt, 4),
        "S_low": round(s_low / fg_cnt, 4),
        "V_mean": round(v_mean, 4),
        "V_std": round(v_std, 4),
        "V_dyn": round(pct(fg_v, 0.9) - pct(fg_v, 0.1), 4),
        "mud_ratio": round(mud_cnt / fg_cnt, 4),
        "hue_ent": round(hue_ent, 4),
        "hue_bins": active_bins,
        "hue_contrast": round(hue_contrast, 4),
        "cool_ratio": round(cool_ratio, 4),
        "wc_bal": round(warm_cool_bal, 4),
        "flat_plane": round(flat_cnt / max(1, grad_cnt), 4),
        "edge_dens": round(edge_cnt / max(1, grad_cnt), 4),
        "grad_mean": round(grad_sum / max(1, grad_cnt), 3),
        "qcolor_cnt": len(qcolors),
        "cell_div": round(cell_div, 2),
    }

def extract_prompt_features(p):
    if not p:
        return None
    pl = p.lower()
    ornament_words = ["beads", "chain", "silver", "coral", "turquoise", "embroidery", "embroidered",
                      "hairpin", "tassel", "flowers", "floral", "curls", "brocade", "coins",
                      "bangle", "earring", "necklace", "pendant", "jewelry", "jewel", "gold", "pearl"]
    orn_hits = sum(len(re.findall(r'\b' + w, pl)) for w in ornament_words)
    color_families = {
        "red": r'\b(red|crimson|vermilion|brick|coral|burgundy|rose|scarlet)\b',
        "ochre_gold": r'\b(ochre|gold|amber|saffron|marigold|yellow|mustard|honey)\b',
        "teal_green": r'\b(teal|turquoise|jade|green|moss|emerald|willow|leaf)\b',
        "blue_navy": r'\b(navy|indigo|blue|slate|cobalt|ink blue)\b',
        "plum_purple": r'\b(plum|purple|violet|lilac|mauve)\b',
        "pink_peach": r'\b(pink|peach|begonia|lotus pink|blush)\b',
    }
    color_fam_cnt = sum(1 for pat in color_families.values() if re.search(pat, pl))
    skin_cool_words = sum(1 for w in ["bare shoulder", "bikini", "cleavage", "dudou", "strapless", "bralette", "bare stomach", "slipped off"] if w in pl)
    return {
        "chars": len(p),
        "words": len(p.split()),
        "has_1999": "reverse: 1999" in pl or "1999" in pl,
        "has_ref_role": "[reference role]" in pl,
        "has_style_tag": "[style]" in pl,
        "has_subdued": "subdued" in pl,
        "has_matte": "matte" in pl,
        "has_color_blocks": "color block" in pl,
        "has_fashion_gesture": "fashion illustration" in pl,
        "has_cool_shadow": "cool cast shadow" in pl or "cool shadow" in pl,
        "orn_hits": orn_hits,
        "color_fam_cnt": color_fam_cnt,
        "cool_skin_hits": skin_cool_words,
    }

files = sorted(glob.glob(os.path.join(GALLERY_DIR, "*.png")))
if os.path.exists(APPROVED_PNG):
    files.append(APPROVED_PNG)

results = []
for f in files:
    bn = os.path.basename(f)
    cat = classify_file(bn)
    if cat == "99_non_portrait_misc":
        continue
    try:
        m = analyze_image(f)
    except Exception as e:
        continue
    if not m:
        continue
    pr = prompts_by_bn.get(bn, "")
    pf = extract_prompt_features(pr)
    results.append({
        "file": bn,
        "cat": cat,
        "has_prompt": bool(pr),
        "metrics": m,
        "pfeat": pf,
        "prompt_preview": pr[:160].replace("\n", " ") if pr else ""
    })

out_path = os.path.join(SCRATCH, "r0x_full_metrics.json")
json.dump(results, open(out_path, "w", encoding="utf-8"), ensure_ascii=False, indent=2)
print(f"Analyzed {len(results)} images, {sum(1 for r in results if r['has_prompt'])} with matched prompts.")

# Aggregate by category
by_cat = defaultdict(list)
for r in results:
    by_cat[r["cat"]].append(r)

keys = ["bg_black", "S_mean", "S_p90", "S_std", "S_high", "hue_ent", "hue_bins", "hue_contrast", "wc_bal", "V_mean", "V_dyn", "flat_plane", "edge_dens", "grad_mean", "qcolor_cnt"]
print("\n=== BY CATEGORY AVERAGES ===")
header = f"{'category':<30} {'N':>3} {'P':>3} " + " ".join(f"{k:>8}" for k in ["S_mean", "S_p90", "S_high", "hue_ent", "h_bins", "h_cont", "wc_bal", "V_dyn", "flat", "edge", "qcol"])
print(header)
for cat in sorted(by_cat.keys()):
    rows = by_cat[cat]
    n = len(rows)
    np_ = sum(1 for r in rows if r["has_prompt"])
    avg = lambda k: sum(r["metrics"][k] for r in rows) / n
    print(f"{cat:<30} {n:>3} {np_:>3} {avg('S_mean'):>8.3f} {avg('S_p90'):>8.3f} {avg('S_high'):>8.3f} {avg('hue_ent'):>8.3f} {avg('hue_bins'):>8.2f} {avg('hue_contrast'):>8.3f} {avg('wc_bal'):>8.3f} {avg('V_dyn'):>8.3f} {avg('flat_plane'):>8.3f} {avg('edge_dens'):>8.3f} {avg('qcolor_cnt'):>8.0f}")

print("\n=== SUSU V1-V4 EXACT COMPARISON ===")
for r in results:
    if "苏酥_r0x" in r["file"]:
        m = r["metrics"]
        pf = r["pfeat"] or {}
        print(f"{r['file']}: bg={m['bg_black']} S_mean={m['S_mean']} S_p90={m['S_p90']} S_high={m['S_high']} hue_ent={m['hue_ent']} bins={m['hue_bins']} h_cont={m['hue_contrast']} wc={m['wc_bal']} V_mean={m['V_mean']} V_dyn={m['V_dyn']} flat={m['flat_plane']} edge={m['edge_dens']} grad={m['grad_mean']} qcol={m['qcolor_cnt']} | prompt_words={pf.get('words')} orn={pf.get('orn_hits')} cfam={pf.get('color_fam_cnt')}")
