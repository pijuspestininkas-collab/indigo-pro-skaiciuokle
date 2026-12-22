(function (root) {
  "use strict";

  const VAT_RATE = 0.21;

  const CONFIDENCE = {
    EXACT: { id: "exact", label: "Tikslus kainynas" },
    FOIL: { id: "foil", label: "Folijos bazė (Chroma)" },
    MARKET: { id: "market", label: "Rinkos orientyras" },
  };

  const TECHNOLOGIES = {
    digital: { id: "digital", label: "Skaitmeninė (nuo 1 vnt.)", factor: 1.0, leadTime: "1–2 d. d." },
    offset: { id: "offset", label: "Ofsetinė (dideli tiražai)", factor: 0.86, leadTime: "3–4 d. d." },
    wide_format: { id: "wide_format", label: "Plačiaformatė (m²)", factor: 1.0, leadTime: "2–3 d. d." },
    silkscreen: { id: "silkscreen", label: "Šilkografija", factor: 1.32, leadTime: "4–5 d. d." },
  };

  const FOIL_PRODUCTS = [
    {
      slug: "lankstinukai-aukso-folija",
      id: "prod_13b",
      title: "Lankstinukai / Kuponai / Sertifikatai",
      shortTitle: "Skrajutės / Kuponai",
      unitLabel: "vnt.",
      paramOrder: ["paperFormat", "paperWeight", "color", "foil", "varnish"],
      defaults: {
        paperFormat: "format-a3-pion",
        paperWeight: "matt-250g",
        color: "4-4",
        foil: "soft-skin-both-sides",
        varnish: "none",
      },
      defaultVolume: 1000,
      note: "Aukso folija 1+0 (vienpusė) įskaičiuota. Blizgaus 250 g / 300 g popieriaus kainos identiškos matiniam.",
    },
    {
      slug: "vizitines-aukso-folija",
      id: "prod_12",
      title: "Vizitinės kortelės",
      shortTitle: "Vizitinės kortelės",
      unitLabel: "vnt.",
      paramOrder: ["paperFormat", "paperWeight", "color", "foil", "varnish", "holes"],
      defaults: {
        paperFormat: "format-90-50",
        paperWeight: "matt-350g",
        color: "4-4",
        foil: "soft-skin-both-sides",
        varnish: "none",
        holes: "none",
      },
      defaultVolume: 500,
      note: "350 g kreidinis matinis popierius, selektyvi aukso folija 1+0. Kampų apvalinimas su folija netaikomas.",
    },
    {
      slug: "sulankstomi-lankstinukai-aukso-folija",
      id: "prod_14a",
      title: "Sulankstomi lankstinukai",
      shortTitle: "Sulankstomi lankstinukai",
      unitLabel: "vnt.",
      paramOrder: ["foldingType", "paperFormatFolded", "paperWeight", "color", "foil", "varnish"],
      defaults: {
        foldingType: "V",
        paperFormatFolded: "format-dl-pion",
        paperWeight: "matt-250g",
        color: "4-4",
        foil: "soft-skin-both-sides",
        varnish: "none",
      },
      defaultVolume: 1000,
      note: "Formatai dinamiškai derinami prie pasirinkto lenkimo tipo. Selektyvi aukso folija 1+0 įskaičiuota.",
    },
    {
      slug: "kvietimai-sulankstomi-aukso-folija",
      id: "prod_81_christmas",
      title: "Sulankstomi kvietimai",
      shortTitle: "Sulankstomi kvietimai",
      unitLabel: "vnt.",
      paramOrder: ["paperFormatFolded", "paperWeight", "color", "foil", "varnish"],
      defaults: {
        paperFormatFolded: "format-a6-poziom",
        paperWeight: "matt-300g",
        color: "4-4",
        foil: "soft-skin-both-sides",
        varnish: "none",
      },
      defaultVolume: 250,
      note: "Lenkimas pusiau (V), 300 g arba 350 g kreidinis matinis popierius, selektyvi aukso folija 1+0.",
    },
    {
      slug: "atvirukai-aukso-folija",
      id: "prod_13cards",
      title: "Atvirukai",
      shortTitle: "Atvirukai",
      unitLabel: "vnt.",
      paramOrder: ["paperFormat", "paperWeight", "color", "foil", "envelopeParchment"],
      defaults: {
        paperFormat: "format-a6-pion",
        paperWeight: "matt-300g",
        color: "4-4",
        foil: "soft-skin-both-sides",
        envelopeParchment: "none",
      },
      defaultVolume: 100,
      note: "A6 (105 × 148 mm), 300 g kreidinis matinis popierius, selektyvi aukso folija 1+0, pasirenkamas baltas vokas.",
    },
    {
      slug: "aplankai-aukso-folija",
      id: "prod_75lux",
      title: "Aplankai",
      shortTitle: "Aplankai",
      unitLabel: "vnt.",
      paramOrder: ["folderFormat", "paperWeight", "color", "foil", "varnish"],
      defaults: {
        folderFormat: "folder-standard-2-crease",
        paperWeight: "matt-350g",
        color: "4-0",
        foil: "soft-skin-front",
        varnish: "none",
      },
      defaultVolume: 250,
      note: "GC1 300 g kartonas (baltas vidus) palaiko tik 4+0 spaudą ir Soft Skin 1+0. 3D UV lakas galimas tik 1+0.",
    },
    {
      slug: "plano-plakatai-aukso-folija",
      id: "prod_55lux",
      title: "Plakatai (SRA3 / A2+ / B2+)",
      shortTitle: "Plakatai (SRA3 / A2+ / B2+)",
      unitLabel: "vnt.",
      paramOrder: ["planoFormat", "paperWeight", "color", "foil", "varnish"],
      defaults: {
        planoFormat: "format-sra3-pion",
        paperWeight: "matt-300g",
        color: "4-0",
        foil: "soft-skin-front",
        varnish: "none",
      },
      defaultVolume: 250,
      note: "Didelio formato plano lakštai ir plakatai (SRA3, A2+, B2+) su selektyvia aukso folija 1+0.",
    },
  ];

  // Unified 19-product Indigo PRO catalog (18 core catalog products + Folders/Aplankai for prod_75lux)
  const CATALOG_PRODUCTS = [
    {
      id: "flyers",
      name: "Skrajutės",
      category: "print",
      unitMode: "vnt",
      unitLabel: "vnt.",
      layers: ["standard", "uv3d", "foil"],
      foilSlug: "lankstinukai-aukso-folija",
      exactKey: "flyers",
      technologies: ["digital", "offset"],
      defaultTech: "digital",
      defaultVolume: 1000,
      presets: [1, 10, 50, 100, 200, 300, 500, 1000, 2000, 3000, 4000, 5000, 10000],
      sheetYieldPerA3: { A6: 8, A5: 4, A4: 2, A3: 1 },
      keywords: "skrajutes kuponai sertifikatai a6 a5 a4 a3 130g ofsetas folija",
    },
    {
      id: "cards",
      name: "Vizitinės kortelės",
      category: "print",
      unitMode: "vnt",
      unitLabel: "vnt.",
      layers: ["standard", "uv3d", "foil"],
      foilSlug: "vizitines-aukso-folija",
      exactKey: "business_cards",
      technologies: ["digital", "offset", "silkscreen"],
      defaultTech: "digital",
      defaultVolume: 500,
      presets: [50, 100, 200, 300, 500, 1000],
      keywords: "vizitines korteles 90x50 350g silk soft touch 3d uv 24 val folija",
    },
    {
      id: "folded_flyers",
      name: "Lankstinukai",
      category: "print",
      unitMode: "vnt",
      unitLabel: "vnt.",
      layers: ["standard", "uv3d", "foil"],
      foilSlug: "sulankstomi-lankstinukai-aukso-folija",
      exactKey: "folded_flyers",
      technologies: ["digital", "offset"],
      defaultTech: "digital",
      defaultVolume: 1000,
      presets: [100, 200, 300, 500, 1000, 2000, 3000, 4000, 5000, 10000],
      variants: [
        { id: "A4_4_4_folded", name: "A4 → 1–2 lenk.", dims: "210 × 297 mm", svg: "A4", exact: true, factor: 1.0 },
        { id: "A5_to_A6", name: "A5 → A6 (1 lenk.)", dims: "148 × 210 mm", svg: "A5", exact: false, factor: 0.78 },
        { id: "A3_to_A4", name: "A3 → A4 (1 lenk.)", dims: "297 × 420 mm", svg: "A3", exact: false, factor: 1.55 },
      ],
      keywords: "lankstinukai sulankstomi lenkimai bigavimas dl a4 a3 z c v folija",
    },
    {
      id: "letterheads",
      name: "Firminiai blankai",
      category: "print",
      unitMode: "vnt",
      unitLabel: "vnt.",
      layers: ["standard"],
      exactKey: "letterheads",
      technologies: ["digital", "offset"],
      defaultTech: "digital",
      defaultVolume: 1000,
      presets: [100, 200, 300, 500, 1000, 2000, 3000, 4000, 5000, 10000],
      variants: [
        { id: "A4_90", name: "A4 (90 g ofset.)", dims: "210 × 297 mm", svg: "A4", exact: true, factor: 1.0 },
        { id: "A4_120", name: "A4 (120 g prem.)", dims: "210 × 297 mm", svg: "A4", exact: false, factor: 1.18 },
        { id: "A5_90", name: "A5 (90 g ofset.)", dims: "148 × 210 mm", svg: "A5", exact: false, factor: 0.68 },
      ],
      keywords: "firminiai blankai a4 90g ofsetinis popierius",
    },
    {
      id: "posters",
      name: "Plakatai",
      category: "print",
      unitMode: "hybrid",
      unitLabel: "vnt.",
      layers: ["standard", "foil"],
      foilSlug: "plano-plakatai-aukso-folija",
      exactKey: "posters_a3",
      technologies: ["digital", "wide_format", "offset"],
      defaultTech: "digital",
      defaultVolume: 100,
      presets: [1, 5, 10, 25, 50, 100, 200, 300, 500, 1000, 2000, 3000, 4000, 5000, 10000],
      defaultWidthCm: 70,
      defaultHeightCm: 100,
      areaPresets: [
        { label: "70 × 100 cm", w: 70, h: 100 },
        { label: "100 × 140 cm", w: 100, h: 140 },
        { label: "120 × 180 cm", w: 120, h: 180 },
      ],
      variants: [
        { id: "A3", name: "A3", dims: "297 × 420 mm", svg: "A3", exact: true, factor: 1.0, useArea: false },
        { id: "A2", name: "A2", dims: "420 × 594 mm", svg: "A3", exact: false, factor: 2.6, useArea: false },
        { id: "A1", name: "A1", dims: "594 × 841 mm", svg: "A3", exact: false, factor: 4.8, useArea: false },
        { id: "A0", name: "A0", dims: "841 × 1189 mm", svg: "A3", exact: false, factor: 8.2, useArea: false },
        { id: "custom_m2", name: "Nestand. (m²)", dims: "Plotis × aukštis", svg: "A3", exact: false, factor: 1.0, useArea: true },
      ],
      keywords: "plakatai a3 a2 a1 a0 sra3 a2+ b2+ placiaformate folija",
    },
    {
      id: "invitations",
      name: "Kvietimai",
      category: "print",
      unitMode: "vnt",
      unitLabel: "vnt.",
      layers: ["standard", "uv3d", "foil"],
      foilSlug: "kvietimai-sulankstomi-aukso-folija",
      technologies: ["digital", "silkscreen", "offset"],
      defaultTech: "digital",
      defaultVolume: 100,
      presets: [1, 10, 25, 50, 100, 250, 500, 1000],
      variants: [
        { id: "std_A6", name: "Vienos dalies A6/DL", dims: "105 × 148 mm", svg: "A6", factor: 1.0 },
        { id: "folded_A5", name: "Sulenktas A5→A6", dims: "148 × 210 mm", svg: "A5", factor: 1.42 },
        { id: "square_150", name: "Kvadratinis 150×150", dims: "150 × 150 mm", svg: "format-150-150", factor: 1.55 },
      ],
      keywords: "kvietimai sventiniai verslo sulankstomi 3d uv folija",
    },
    {
      id: "postcards",
      name: "Atvirukai",
      category: "print",
      unitMode: "vnt",
      unitLabel: "vnt.",
      layers: ["standard", "uv3d", "foil"],
      foilSlug: "atvirukai-aukso-folija",
      technologies: ["digital", "offset", "silkscreen"],
      defaultTech: "digital",
      defaultVolume: 100,
      presets: [1, 10, 25, 50, 100, 250, 500, 1000],
      variants: [
        { id: "A6", name: "A6", dims: "105 × 148 mm", svg: "A6", factor: 1.0 },
        { id: "DL", name: "DL", dims: "99 × 210 mm", svg: "format-dl-pion", factor: 1.14 },
        { id: "A5", name: "A5", dims: "148 × 210 mm", svg: "A5", factor: 1.4 },
      ],
      keywords: "atvirukai a6 dl a5 vokas 3d uv folija",
    },
    {
      id: "folders",
      name: "Aplankai",
      category: "print",
      unitMode: "vnt",
      unitLabel: "vnt.",
      layers: ["standard", "foil"],
      foilSlug: "aplankai-aukso-folija",
      technologies: ["offset", "digital"],
      defaultTech: "offset",
      defaultVolume: 250,
      presets: [25, 50, 100, 250, 500, 1000],
      variants: [
        { id: "crease_1", name: "Standartinis (1 big.)", dims: "A4 · 350 g", svg: "folder-standard-1-crease", factor: 0.94 },
        { id: "crease_2", name: "Standartinis (2 big.)", dims: "A4 · 350 g", svg: "folder-standard-2-crease", factor: 1.0 },
        { id: "crease_2_plus", name: "Standart. Plus", dims: "A4 · talpus", svg: "folder-standard-plus-2-crease", factor: 1.12 },
      ],
      keywords: "aplankai deklai imautes bigavimas gc1 kartonas folija",
    },
    {
      id: "uv3d_service",
      name: "3D UV lakavimas (A3)",
      category: "print",
      unitMode: "vnt",
      unitLabel: "lapų",
      layers: ["uv3d"],
      exactKey: "uv3d_a3",
      technologies: ["digital"],
      defaultTech: "digital",
      defaultVolume: 100,
      presets: [5, 10, 25, 50, 100, 150, 200, 300, 400, 500, 600, 700, 800, 900, 1000],
      keywords: "3d uv lakavimas a3 22 36 61 80 100 mic iskilus lakas",
    },
    {
      id: "calendars",
      name: "Kalendoriai (2027 m.)",
      category: "print",
      unitMode: "vnt",
      unitLabel: "vnt.",
      layers: ["standard"],
      technologies: ["digital", "offset"],
      defaultTech: "digital",
      defaultVolume: 50,
      presets: [1, 10, 25, 50, 100, 250, 500],
      variants: [
        { id: "wall_2027_3part", name: "Sieninis 3 dalių", dims: "2027 m. kolekcija", svg: "A4", factor: 1.0 },
        { id: "wall_2027_1part", name: "Sieninis 1 dalies", dims: "2027 m. kolekcija", svg: "A4", factor: 0.78 },
        { id: "desk_2027", name: "Stalinis vartomas", dims: "2027 m. kolekcija", svg: "format-a5-poziom", factor: 0.85 },
        { id: "pocket_2027", name: "Kišeninis", dims: "70 × 100 mm", svg: "format-a7-pion", factor: 0.16 },
      ],
      keywords: "kalendoriai 2027 sieniniai staliniai kiseniniai",
    },
    {
      id: "catalogs",
      name: "Katalogai",
      category: "print",
      unitMode: "vnt",
      unitLabel: "vnt.",
      layers: ["standard"],
      technologies: ["digital", "offset"],
      defaultTech: "digital",
      defaultVolume: 100,
      hasPages: true,
      pageOptions: [16, 24, 32, 48, 64],
      defaultPages: 24,
      presets: [1, 10, 25, 50, 100, 250, 500, 1000],
      variants: [
        { id: "A5", name: "A5 kabėmis", dims: "148 × 210 mm", svg: "A5", factor: 1.0 },
        { id: "A4", name: "A4 kabėmis", dims: "210 × 297 mm", svg: "A4", factor: 1.52 },
        { id: "A4_pur", name: "A4 klijuotas PUR", dims: "210 × 297 mm", svg: "A4", factor: 1.88 },
      ],
      keywords: "katalogai pur kabemis puslapiai ofsetine skaitmenine",
    },
    {
      id: "booklets",
      name: "Bukletai",
      category: "print",
      unitMode: "vnt",
      unitLabel: "vnt.",
      layers: ["standard"],
      technologies: ["digital", "offset"],
      defaultTech: "digital",
      defaultVolume: 100,
      hasPages: true,
      pageOptions: [8, 12, 16, 20, 24],
      defaultPages: 12,
      presets: [1, 10, 25, 50, 100, 250, 500, 1000],
      variants: [
        { id: "A5", name: "A5", dims: "148 × 210 mm", svg: "A5", factor: 0.9 },
        { id: "A4", name: "A4", dims: "210 × 297 mm", svg: "A4", factor: 1.35 },
        { id: "sq_210", name: "210 × 210 mm", dims: "Kvadratinis", svg: "format-150-150", factor: 1.28 },
      ],
      keywords: "bukletai segti kabemis 8 12 16 20 24 psl",
    },
    {
      id: "notepads",
      name: "Užrašų lapeliai",
      category: "print",
      unitMode: "vnt",
      unitLabel: "vnt.",
      layers: ["standard"],
      technologies: ["offset", "digital"],
      defaultTech: "offset",
      defaultVolume: 100,
      presets: [10, 25, 50, 100, 250, 500, 1000],
      variants: [
        { id: "A6_50", name: "A6 (50 lapų)", dims: "105 × 148 mm", svg: "A6", factor: 1.0 },
        { id: "A5_50", name: "A5 (50 lapų)", dims: "148 × 210 mm", svg: "A5", factor: 1.58 },
        { id: "cube_90", name: "Kubas 90×90", dims: "400 lapų", svg: "format-65-65", factor: 2.65 },
      ],
      keywords: "uzrasu lapeliai blokeliai kubai klijuoti",
    },
    {
      id: "stickers",
      name: "Lipdukai",
      category: "print",
      unitMode: "vnt",
      unitLabel: "vnt.",
      layers: ["standard"],
      technologies: ["digital", "wide_format", "silkscreen"],
      defaultTech: "digital",
      defaultVolume: 100,
      presets: [1, 10, 50, 100, 250, 500, 1000],
      variants: [
        { id: "paper", name: "Popieriniai", dims: "Stačiakampiai", svg: "format-85-55", factor: 1.0 },
        { id: "contour", name: "Figūriniai", dims: "Kontūrinis pjovimas", svg: "format-65-65", factor: 1.35 },
        { id: "pvc", name: "PVC atsparūs", dims: "Drėgmei ir UV", svg: "format-85-55", factor: 1.5 },
      ],
      keywords: "lipdukai popieriniai pvc figuriniai konturiniai silkografija",
    },
    {
      id: "canvas",
      name: "Spauda ant drobės",
      category: "print",
      unitMode: "m2",
      unitLabel: "vnt.",
      layers: ["standard"],
      technologies: ["wide_format"],
      defaultTech: "wide_format",
      defaultVolume: 1,
      defaultWidthCm: 60,
      defaultHeightCm: 90,
      areaPresets: [
        { label: "40 × 60 cm", w: 40, h: 60 },
        { label: "60 × 90 cm", w: 60, h: 90 },
        { label: "80 × 120 cm", w: 80, h: 120 },
      ],
      presets: [1, 2, 5, 10, 20],
      variants: [
        { id: "framed_3cm", name: "Ant 3 cm porėmio", dims: "Paruošta kabinti", svg: "format-a4-poziom", factor: 1.0 },
        { id: "roll_only", name: "Drobė be porėmio", dims: "Rulone (m²)", svg: "format-a4-poziom", factor: 0.65 },
      ],
      keywords: "drobe fotodrobe paveikslas poremis placiaformate m2",
    },
    {
      id: "banners",
      name: "Tentai (iki 1,6 m)",
      category: "outdoor",
      unitMode: "m2",
      unitLabel: "vnt.",
      layers: ["standard"],
      technologies: ["wide_format"],
      defaultTech: "wide_format",
      defaultVolume: 1,
      maxSeamlessWidthCm: 160,
      defaultWidthCm: 150,
      defaultHeightCm: 300,
      areaPresets: [
        { label: "100 × 200 cm", w: 100, h: 200 },
        { label: "150 × 300 cm", w: 150, h: 300 },
        { label: "160 × 400 cm", w: 160, h: 400 },
      ],
      presets: [1, 2, 5, 10, 20],
      variants: [
        { id: "pvc_510", name: "PVC 510 g (su žiedais)", dims: "Plotis iki 1,6 m be siūlės", svg: "format-dl-poziom", factor: 1.0 },
        { id: "mesh", name: "Tinklinis Mesh", dims: "Vėjui laidus", svg: "format-dl-poziom", factor: 1.12 },
        { id: "blockout", name: "Blockout 4+4", dims: "Dvipusis tentas", svg: "format-dl-poziom", factor: 1.55 },
      ],
      keywords: "tentai lauko reklama pvc mesh blockout 1.6 m placiaformate m2",
    },
    {
      id: "flags",
      name: "Vėliavos",
      category: "outdoor",
      unitMode: "m2",
      unitLabel: "vnt.",
      layers: ["standard"],
      technologies: ["wide_format", "silkscreen"],
      defaultTech: "wide_format",
      defaultVolume: 2,
      defaultWidthCm: 100,
      defaultHeightCm: 200,
      areaPresets: [
        { label: "100 × 150 cm", w: 100, h: 150 },
        { label: "100 × 200 cm", w: 100, h: 200 },
        { label: "150 × 300 cm", w: 150, h: 300 },
      ],
      presets: [1, 2, 5, 10, 25],
      variants: [
        { id: "classic_115", name: "Reklaminė 115 g", dims: "Sublimacinė spauda", svg: "A4", factor: 1.0 },
        { id: "beach_flag", name: "Paplūdimio vėliava", dims: "Spaudinys (m²)", svg: "format-dl-pion", factor: 1.25 },
      ],
      keywords: "veliavos papludimio reklamines lauko reklama m2",
    },
    {
      id: "vinyl_stickers",
      name: "Viniliniai lipdukai",
      category: "outdoor",
      unitMode: "m2",
      unitLabel: "vnt.",
      layers: ["standard"],
      technologies: ["wide_format", "silkscreen"],
      defaultTech: "wide_format",
      defaultVolume: 1,
      defaultWidthCm: 150,
      defaultHeightCm: 100,
      areaPresets: [
        { label: "100 × 100 cm", w: 100, h: 100 },
        { label: "150 × 100 cm", w: 150, h: 100 },
        { label: "200 × 150 cm", w: 200, h: 150 },
      ],
      presets: [1, 2, 5, 10, 20],
      variants: [
        { id: "pvc_std", name: "Blizgi / matinė PVC", dims: "Vitrinoms ir sienoms", svg: "format-a4-poziom", factor: 1.0 },
        { id: "one_way", name: "One Way Vision", dims: "Perforuota stiklui", svg: "format-a4-poziom", factor: 1.38 },
        { id: "cast_auto", name: "Lieta automobilinė", dims: "Transportui", svg: "format-a4-poziom", factor: 1.65 },
      ],
      keywords: "viniliniai lipdukai vitrinos one way vision automobiliai m2",
    },
    {
      id: "plotter_cutting",
      name: "Plėvelių pjaustymas",
      category: "outdoor",
      unitMode: "m2",
      unitLabel: "vnt.",
      layers: ["standard"],
      technologies: ["wide_format"],
      defaultTech: "wide_format",
      defaultVolume: 1,
      defaultWidthCm: 100,
      defaultHeightCm: 100,
      areaPresets: [
        { label: "100 × 50 cm", w: 100, h: 50 },
        { label: "100 × 100 cm", w: 100, h: 100 },
        { label: "200 × 100 cm", w: 200, h: 100 },
      ],
      presets: [1, 2, 5, 10, 20],
      variants: [
        { id: "oracal_color", name: "Oracal spalvota", dims: "Su perkėlimo juosta", svg: "format-150-150", factor: 1.0 },
        { id: "print_cut", name: "Spauda + ploteriavimas", dims: "Kontūrinis pjovimas", svg: "format-150-150", factor: 1.35 },
        { id: "frosted_glass", name: "Šerkšno stiklo plėvelė", dims: "Matinė biurams", svg: "format-150-150", factor: 1.28 },
      ],
      keywords: "pleveliu pjaustymas ploteriavimas oracal serksno raides m2",
    },
  ];

  const PARAM_LABELS = {
    paperFormat: "Formatas",
    paperFormatFolded: "Formatas (sulankstytas)",
    foldingType: "Lenkimo tipas",
    folderFormat: "Aplanko formatas",
    planoFormat: "Lakšto formatas",
    paperWeight: "Popierius",
    color: "Spalvingumas",
    foil: "Laminavimas",
    varnish: "3D UV lakas",
    holes: "Skylutė",
    envelopeParchment: "Vokas",
  };

  const FORMAT_META = {
    "format-a3-pion": { name: "A3", dims: "297 × 420 mm", w: 297, h: 420 },
    "format-a4-pion": { name: "A4", dims: "210 × 297 mm", w: 210, h: 297 },
    "format-a4-poziom": { name: "A4 horiz.", dims: "297 × 210 mm", w: 297, h: 210 },
    "format-a5-pion": { name: "A5", dims: "148 × 210 mm", w: 148, h: 210 },
    "format-a5-poziom": { name: "A5 horiz.", dims: "210 × 148 mm", w: 210, h: 148 },
    "format-a6-pion": { name: "A6", dims: "105 × 148 mm", w: 105, h: 148 },
    "format-a6-poziom": { name: "A6 horiz.", dims: "148 × 105 mm", w: 148, h: 105 },
    "format-a7-pion": { name: "A7", dims: "74 × 105 mm", w: 74, h: 105 },
    "format-dl-pion": { name: "DL", dims: "99 × 210 mm", w: 99, h: 210 },
    "format-dl-poziom": { name: "DL horiz.", dims: "210 × 99 mm", w: 210, h: 99 },
    "format-198-210": { name: "198 × 210", dims: "198 × 210 mm", w: 198, h: 210 },
    "format-105-297": { name: "105 × 297", dims: "105 × 297 mm", w: 105, h: 297 },
    "format-150-150": { name: "150 × 150", dims: "150 × 150 mm", w: 150, h: 150 },
    "format-90-50": { name: "90 × 50", dims: "90 × 50 mm", w: 90, h: 50 },
    "format-85-55": { name: "85 × 55", dims: "85 × 55 mm", w: 85, h: 55 },
    "format-65-65": { name: "65 × 65", dims: "65 × 65 mm", w: 65, h: 65 },
    "format-85-25": { name: "85 × 25", dims: "85 × 25 mm", w: 85, h: 25 },
    "folder-standard-1-crease": { name: "Standartinis", dims: "1 bigavimas (A4)", w: 220, h: 310, kind: "folder" },
    "folder-standard-2-crease": { name: "Standartinis", dims: "2 bigavimai (A4)", w: 225, h: 310, kind: "folder" },
    "folder-standard-plus-2-crease": { name: "Standart. Plus", dims: "2 bigavimai (talpus)", w: 235, h: 310, kind: "folder" },
    "format-sra3-pion": { name: "SRA3", dims: "320 × 450 mm", w: 320, h: 450 },
    "format-a2-plus-poziom": { name: "A2+", dims: "620 × 440 mm", w: 620, h: 440 },
    "format-b2-plus-poziom": { name: "B2+", dims: "680 × 480 mm", w: 680, h: 480 },
    A6: { name: "A6", dims: "105 × 148 mm", w: 105, h: 148 },
    A5: { name: "A5", dims: "148 × 210 mm", w: 148, h: 210 },
    A4: { name: "A4", dims: "210 × 297 mm", w: 210, h: 297 },
    A3: { name: "A3", dims: "297 × 420 mm", w: 297, h: 420 },
  };

  const VALUE_LABELS = {
    "matt-250g": "250 g matinis",
    "matt-300g": "300 g matinis",
    "matt-350g": "350 g matinis",
    "back-gc1-cardboard-300g-bottom-white": "300 g GC1 kartonas",
    "4-4": "4/4 dvipusė spalvota",
    "4-0": "4/0 vienpusė spalvota",
    "1-1": "1/1 dvipusė juoda",
    "soft-skin-front": "Soft Skin 1+0",
    "soft-skin-both-sides": "Soft Skin 1+1",
    "uv-3d-selective-front": "3D UV 1+0",
    "uv-3d-selective-both-sides": "3D UV 1+1",
    V: "V · pusiau (1 lenk.)",
    Z: "Z · armonikėlė (2 lenk.)",
    C: "C · į vidų (2 lenk.)",
    ZigZag: "Zig-Zag (3 lenk.)",
    "Na-pol-na-pol": "Kryžminis (2 lenk.)",
    altar: "Varteliai (Altar)",
    hole: "Su skylute",
    white: "Su baltu voku",
  };

  const FORMAT_SORT_ORDER = [
    "format-a3-pion", "format-a4-pion", "format-a4-poziom",
    "format-a5-pion", "format-a5-poziom", "format-a6-pion", "format-a6-poziom",
    "format-a7-pion", "format-dl-pion", "format-dl-poziom",
    "format-198-210", "format-105-297", "format-150-150",
    "format-90-50", "format-85-55", "format-65-65", "format-85-25",
    "folder-standard-1-crease", "folder-standard-2-crease", "folder-standard-plus-2-crease",
    "format-sra3-pion", "format-a2-plus-poziom", "format-b2-plus-poziom",
  ];

  function round2(n) {
    return Math.round((Number(n) + Number.EPSILON) * 100) / 100;
  }

  function round1(n) {
    return Math.round((Number(n) + Number.EPSILON) * 10) / 10;
  }

  function normalizeVal(v) {
    return v == null || v === "" ? "none" : String(v);
  }

  function getItemVal(item, key) {
    return normalizeVal(item && item.params ? item.params[key] : null);
  }

  function getValueLabel(key, rawVal) {
    const val = normalizeVal(rawVal);
    if (key === "varnish" && val === "none") return "Be 3D UV";
    if (key === "holes" && val === "none") return "Be skylutės";
    if (key === "envelopeParchment" && val === "none") return "Be voko";
    if (FORMAT_META[val]) {
      return FORMAT_META[val].name + " (" + FORMAT_META[val].dims + ")";
    }
    return VALUE_LABELS[val] || val;
  }

  function sortValues(key, values) {
    const arr = values.slice();
    if (
      key === "paperFormat" || key === "paperFormatFolded" ||
      key === "folderFormat" || key === "planoFormat"
    ) {
      arr.sort((a, b) => {
        const ia = FORMAT_SORT_ORDER.indexOf(a);
        const ib = FORMAT_SORT_ORDER.indexOf(b);
        return (ia === -1 ? 999 : ia) - (ib === -1 ? 999 : ib);
      });
    } else if (key === "color") {
      const rank = { "4-4": 0, "4-0": 1, "1-1": 2 };
      arr.sort((a, b) => (rank[a] ?? 9) - (rank[b] ?? 9));
    } else if (key === "foil") {
      const rank = { "soft-skin-both-sides": 0, "soft-skin-front": 1 };
      arr.sort((a, b) => (rank[a] ?? 9) - (rank[b] ?? 9));
    } else if (key === "varnish") {
      const rank = { none: 0, "uv-3d-selective-front": 1, "uv-3d-selective-both-sides": 2 };
      arr.sort((a, b) => (rank[a] ?? 9) - (rank[b] ?? 9));
    } else if (key === "foldingType") {
      const rank = { V: 0, Z: 1, C: 2, ZigZag: 3, "Na-pol-na-pol": 4, altar: 5 };
      arr.sort((a, b) => (rank[a] ?? 9) - (rank[b] ?? 9));
    } else if (key === "holes" || key === "envelopeParchment") {
      arr.sort((a, b) => (a === "none" ? -1 : b === "none" ? 1 : a.localeCompare(b)));
    } else if (key === "paperWeight") {
      const rank = {
        "matt-250g": 0, "matt-300g": 1, "matt-350g": 2,
        "back-gc1-cardboard-300g-bottom-white": 3,
      };
      arr.sort((a, b) => (rank[a] ?? 9) - (rank[b] ?? 9));
    }
    return arr;
  }

  function getFoilTiers(dataset, item) {
    if (!dataset || !item) return [];
    if (Array.isArray(dataset.volumes) && Array.isArray(item.prices)) {
      return dataset.volumes.map((volume, idx) => ({
        volume,
        basePrice: Number(item.prices[idx]),
        confidence: CONFIDENCE.FOIL,
        interpolated: false,
      }));
    }
    if (Array.isArray(item.tiers)) {
      return item.tiers.map(([volume, basePrice]) => ({
        volume: Number(volume),
        basePrice: Number(basePrice),
        confidence: CONFIDENCE.FOIL,
        interpolated: false,
      }));
    }
    return [];
  }

  function reconcileFoilSelection(dataset, paramOrder, desiredParams, changedKey) {
    const items = (dataset && dataset.items) || [];
    if (!items.length) return { params: {}, item: null };

    const target = {};
    for (const k of paramOrder) {
      target[k] = normalizeVal(desiredParams && desiredParams[k]);
    }

    let pool = items;
    if (changedKey && paramOrder.includes(changedKey)) {
      const anchored = items.filter((it) => getItemVal(it, changedKey) === target[changedKey]);
      if (anchored.length) pool = anchored;
    }

    let bestItem = pool[0];
    let bestScore = -1;
    for (const it of pool) {
      let score = 0;
      for (let i = 0; i < paramOrder.length; i++) {
        const k = paramOrder[i];
        const weight = (paramOrder.length - i) * 10;
        const iv = getItemVal(it, k);
        if (iv === target[k]) {
          score += weight;
        } else if (
          k === "varnish" &&
          target[k] === "uv-3d-selective-both-sides" &&
          iv === "uv-3d-selective-front"
        ) {
          score += 5;
        }
      }
      if (score > bestScore) {
        bestScore = score;
        bestItem = it;
      }
    }

    const resolved = {};
    for (const k of paramOrder) {
      resolved[k] = getItemVal(bestItem, k);
    }
    return { params: resolved, item: bestItem };
  }

  function getFoilOptionGroups(dataset, paramOrder, activeParams) {
    const items = (dataset && dataset.items) || [];
    const groups = [];
    let upstreamPool = items;

    for (const key of paramOrder) {
      const allValsSet = new Set();
      const validUpstreamSet = new Set();
      for (const it of items) allValsSet.add(getItemVal(it, key));
      for (const it of upstreamPool) validUpstreamSet.add(getItemVal(it, key));

      const sortedVals = sortValues(key, Array.from(allValsSet));
      const activeVal = normalizeVal(activeParams[key]);

      groups.push({
        key,
        label: PARAM_LABELS[key] || key,
        options: sortedVals.map((val) => ({
          value: val,
          label: getValueLabel(key, val),
          active: val === activeVal,
          disabled: !validUpstreamSet.has(val),
        })),
      });

      upstreamPool = upstreamPool.filter((it) => getItemVal(it, key) === activeVal);
    }

    return groups;
  }

  function computeStandardProduct(stdData, productId, config) {
    if (!stdData || !stdData.products) return { tiers: [], summaryParts: [], resolvedConfig: config };

    if (productId === "flyers") {
      const prod = stdData.products.flyers;
      const variants = prod.variants;

      const format = config.format || "A5";
      let color = config.color || "4+4";
      let folding = config.folding || "none";

      const formatVariants = variants.filter((v) => v.format === format);
      const validColors = Array.from(new Set(formatVariants.map((v) => v.color)));
      if (!validColors.includes(color)) color = validColors[0];

      const colorVariants = formatVariants.filter((v) => v.color === color);
      const validFoldings = Array.from(new Set(colorVariants.map((v) => v.folding)));
      if (!validFoldings.includes(folding)) folding = validFoldings[0];

      const variant =
        colorVariants.find((v) => v.folding === folding) || colorVariants[0] || variants[0];

      const tiers = prod.volumes.map((vol, idx) => {
        const basePrice = Number(variant.prices[idx]);
        const isOffset = variant.offsetFrom != null && vol >= variant.offsetFrom;
        const productionType = isOffset ? "Ofsetinė" : "Skaitmeninė";
        const leadTime = isOffset ? "3–4 d. d." : "1–2 d. d.";

        let cheaperHint = null;
        if (idx + 1 < prod.volumes.length && Number(variant.prices[idx + 1]) < basePrice) {
          cheaperHint = {
            targetQty: prod.volumes[idx + 1],
            targetBasePrice: Number(variant.prices[idx + 1]),
          };
        }

        return {
          volume: vol,
          basePrice,
          productionType,
          leadTime,
          offsetFrom: variant.offsetFrom,
          cheaperHint,
          confidence: CONFIDENCE.EXACT,
          interpolated: false,
        };
      });

      const summaryParts = [
        variant.format + " (" + variant.dims + ")",
        prod.paper,
        variant.color,
        variant.folding === "1_2_folds" ? "1 arba 2 lenkimai" : "Be lenkimo",
      ];

      return {
        productTitle: prod.name,
        unitLabel: prod.unit_label,
        confidence: CONFIDENCE.EXACT,
        resolvedConfig: { format: variant.format, color: variant.color, folding: variant.folding },
        validColors,
        validFoldings,
        tiers,
        summaryParts,
        offsetFrom: variant.offsetFrom,
      };
    }

    if (productId === "business_cards") {
      const prod = stdData.products.business_cards;
      const color = config.color === "4+0" ? "4+0" : "4+4";
      const lamination = prod.addons.lamination[config.lamination] ? config.lamination : "none";
      const uv3d = prod.addons.uv3d[config.uv3d] ? config.uv3d : "none";
      const rounding = Boolean(config.rounding);

      const hasAddon = lamination !== "none" || uv3d !== "none" || rounding;
      const leadTime = hasAddon ? prod.addon_lead_time : prod.base_lead_time;
      const productionType = "Skaitmeninė";

      const baseArr = prod.base_prices[color];
      const lamArr = prod.addons.lamination[lamination].prices;
      const uvArr = prod.addons.uv3d[uv3d].prices;
      const rndArr = rounding ? prod.addons.rounding.prices : [0, 0, 0, 0, 0];

      const tiers = prod.volumes.map((vol, idx) => ({
        volume: vol,
        basePrice: round2(baseArr[idx] + lamArr[idx] + uvArr[idx] + rndArr[idx]),
        productionType,
        leadTime,
        offsetFrom: null,
        confidence: CONFIDENCE.EXACT,
        interpolated: false,
      }));

      const summaryParts = [prod.format, prod.paper, color];
      if (lamination !== "none") summaryParts.push("Laminavimas: " + prod.addons.lamination[lamination].label);
      if (uv3d !== "none") summaryParts.push(prod.addons.uv3d[uv3d].label);
      if (rounding) summaryParts.push(prod.addons.rounding.label);

      return {
        productTitle: prod.name,
        unitLabel: prod.unit_label,
        confidence: CONFIDENCE.EXACT,
        resolvedConfig: { color, lamination, uv3d, rounding },
        tiers,
        summaryParts,
        leadTime,
        offsetFrom: null,
      };
    }

    if (productId === "letterheads") {
      const prod = stdData.products.letterheads;
      const tiers = prod.volumes.map((vol, idx) => {
        const isOffset = vol >= prod.offsetFrom;
        return {
          volume: vol,
          basePrice: Number(prod.prices[idx]),
          productionType: isOffset ? "Ofsetinė" : "Skaitmeninė",
          leadTime: isOffset ? "3–4 d. d." : "1–2 d. d.",
          offsetFrom: prod.offsetFrom,
          confidence: CONFIDENCE.EXACT,
          interpolated: false,
        };
      });

      return {
        productTitle: prod.name,
        unitLabel: prod.unit_label,
        confidence: CONFIDENCE.EXACT,
        resolvedConfig: {},
        tiers,
        summaryParts: [prod.format + " (" + prod.dims + ")", prod.paper, prod.color],
        offsetFrom: prod.offsetFrom,
      };
    }

    return { tiers: [], summaryParts: [], resolvedConfig: config };
  }

  function computeUv3dProduct(uvData, thicknessId) {
    if (!uvData || !uvData.thicknesses) return { tiers: [], summaryParts: [] };
    const thickness =
      uvData.thicknesses.find((t) => t.id === thicknessId) || uvData.thicknesses[2];

    const tiers = uvData.volumes.map((vol, idx) => ({
      volume: vol,
      basePrice: Number(thickness.prices[idx]),
      uvLabel: thickness.short + " · 1+0",
      confidence: CONFIDENCE.EXACT,
      interpolated: false,
    }));

    return {
      productTitle: uvData.name,
      unitLabel: uvData.unit_label,
      confidence: CONFIDENCE.EXACT,
      conditions: uvData.conditions,
      thickness,
      tiers,
      summaryParts: ["A3 lakštas (1+0)", "Lako storis: " + thickness.label, "Iki 10 % dengimo"],
    };
  }

  /**
   * Computes market-estimated price for a single print shop & catalog product.
   */
  function estimateShopPriceForProduct(shop, productId, ctx) {
    const r = shop.rates || {};
    const qty = Math.max(1, Number(ctx.qty) || 1);
    const variantFactor = Number(ctx.variantFactor) || 1;
    const sides = ctx.sides === "4+0" ? "4+0" : "4+4";
    const tech = ctx.tech || "digital";
    const techMult = TECHNOLOGIES[tech] ? TECHNOLOGIES[tech].factor : 1.0;
    const pages = Number(ctx.pages) || 16;
    const areaM2 = Math.max(0.05, Number(ctx.areaM2) || 1.0);
    const minOrder = Number(shop.minOrder) || 8.0;

    let raw = 0;
    const scaleCurve = (baseQty, basePrice, exponent) =>
      basePrice * Math.pow(qty / baseQty, exponent);

    if (productId === "cards") {
      if (sides === "4+0") {
        raw = scaleCurve(100, r.cards100_1 || 11, 0.74);
      } else {
        const base500 = r.cards500_2 || 34;
        const base100 = r.cards100_2 || 16;
        if (qty <= 500) {
          raw = base100 + ((base500 - base100) * Math.max(0, qty - 100)) / 400;
          if (qty < 100) raw = base100 * Math.pow(qty / 100, 0.45);
        } else {
          raw = base500 * Math.pow(qty / 500, 0.72);
        }
      }
      raw *= variantFactor * techMult;
    } else if (productId === "flyers" || productId === "folded_flyers") {
      const f100 = r.flyers100_1 || 15;
      const f1000 = r.flyers1000_2 || 74;
      const sideFactor = sides === "4+4" ? 1.24 : 1.0;
      const formatFactor = ctx.format === "A6" ? 0.65 : ctx.format === "A4" ? 1.48 : ctx.format === "A3" ? 2.25 : 1.0;
      const foldFactor = productId === "folded_flyers" || ctx.folding === "1_2_folds" ? 1.2 : 1.0;
      if (qty <= 100) {
        raw = f100 * Math.pow(qty / 100, 0.45) * sideFactor;
      } else {
        raw = f1000 * Math.pow(qty / 1000, 0.66) * (sides === "4+0" ? 0.8 : 1.0);
      }
      raw *= formatFactor * foldFactor * variantFactor * techMult;
    } else if (productId === "letterheads") {
      raw = scaleCurve(100, r.letterhead100 || 16, 0.68) * variantFactor * techMult;
    } else if (productId === "posters") {
      if (ctx.useArea) {
        raw = (r.bannerM2 || 13.5) * 1.15 * areaM2 * Math.pow(qty, 0.88);
      } else {
        raw = (r.posterA3 || 2.0) * Math.pow(qty, 0.72) * variantFactor * techMult;
      }
    } else if (productId === "invitations" || productId === "postcards") {
      const base = (r.cards100_2 || 16) * (productId === "invitations" ? 1.95 : 1.55);
      raw = scaleCurve(100, base, 0.68) * (sides === "4+0" ? 0.85 : 1.0) * variantFactor * techMult;
    } else if (productId === "folders") {
      raw = scaleCurve(100, r.folder100 || 170, 0.72) * (sides === "4+4" ? 1.14 : 1.0) * variantFactor * techMult;
    } else if (productId === "uv3d_service") {
      raw = scaleCurve(100, 52, 0.56) * variantFactor;
    } else if (productId === "calendars") {
      raw = (r.calendar2027_3part || 3.8) * Math.pow(qty, 0.84) * variantFactor * techMult;
    } else if (productId === "catalogs" || productId === "booklets") {
      const baseUnit = r.brochureA5_unit50 || 1.65;
      const pageFactor = Math.pow(pages / 16, 0.78);
      raw = baseUnit * 50 * Math.pow(qty / 50, 0.74) * pageFactor * variantFactor * techMult;
    } else if (productId === "notepads") {
      raw = scaleCurve(100, r.notepad50_100 || 65, 0.74) * variantFactor * techMult;
    } else if (productId === "stickers") {
      raw = scaleCurve(100, r.stickerPaper100 || 10.5, 0.68) * variantFactor * techMult;
    } else if (productId === "canvas") {
      raw = (r.canvasM2 || 32) * areaM2 * Math.pow(qty, 0.92) * variantFactor;
    } else if (productId === "banners") {
      raw = (r.bannerM2 || 13.5) * areaM2 * Math.pow(qty, 0.9) * variantFactor;
    } else if (productId === "flags") {
      raw = (r.flagM2 || 21.5) * areaM2 * Math.pow(qty, 0.88) * variantFactor * techMult;
    } else if (productId === "vinyl_stickers") {
      raw = (r.vinylM2 || 16.5) * areaM2 * Math.pow(qty, 0.9) * variantFactor * techMult;
    } else if (productId === "plotter_cutting") {
      raw = (r.plotterM2 || 18.0) * areaM2 * Math.pow(qty, 0.9) * variantFactor;
    } else {
      raw = minOrder;
    }

    if (ctx.layer === "uv3d" && productId !== "uv3d_service") {
      raw += Math.max(15, 0.14 * qty);
    } else if (ctx.layer === "foil") {
      raw = raw * 1.85 + 24;
    }

    return round2(Math.max(minOrder, raw));
  }

  /**
   * Computes Lithuanian market statistics strictly excluding shops where isSelf === true.
   */
  function computeMarketBenchmark(shopsData, productId, ctx, ourNetPrice) {
    const allShops = (shopsData && shopsData.shops) || [];
    const externalShops = allShops.filter((s) => !s.isSelf);
    const selfShop = allShops.find((s) => s.isSelf) || null;

    const externalPrices = externalShops
      .map((s) => ({
        shop: s,
        price: estimateShopPriceForProduct(s, productId, ctx),
      }))
      .sort((a, b) => a.price - b.price);

    const nums = externalPrices.map((x) => x.price);
    const count = nums.length;
    if (!count) {
      return {
        externalCount: 0,
        totalCount: allShops.length,
        selfShop,
        min: 0,
        avg: 0,
        median: 0,
        max: 0,
        shopRows: [],
        positionVsMedianPct: 0,
        positionLabel: "Nėra rinkos duomenų",
      };
    }

    const min = nums[0];
    const max = nums[count - 1];
    const avg = round2(nums.reduce((acc, v) => acc + v, 0) / count);
    const mid = Math.floor(count / 2);
    const median =
      count % 2 === 1 ? nums[mid] : round2((nums[mid - 1] + nums[mid]) / 2);

    const shopRows = externalPrices.map((x) => ({
      id: x.shop.id,
      name: x.shop.name,
      domain: x.shop.domain,
      city: x.shop.city,
      segment: x.shop.segment,
      isSelf: false,
      pricingMode: x.shop.pricingMode,
      lastChecked: x.shop.lastChecked,
      price: x.price,
    }));

    if (selfShop) {
      shopRows.push({
        id: selfShop.id,
        name: selfShop.name,
        domain: selfShop.domain,
        city: selfShop.city,
        segment: selfShop.segment,
        isSelf: true,
        pricingMode: selfShop.pricingMode,
        lastChecked: selfShop.lastChecked,
        price: ourNetPrice != null ? round2(ourNetPrice) : estimateShopPriceForProduct(selfShop, productId, ctx),
      });
    }
    shopRows.sort((a, b) => a.price - b.price);

    const refPrice = ourNetPrice != null ? Number(ourNetPrice) : median;
    const positionVsMedianPct = median > 0 ? round1(((refPrice - median) / median) * 100) : 0;
    let positionLabel = "Rinkos medianos zonoje";
    if (positionVsMedianPct <= -5) {
      positionLabel = "Žemiau K_med (" + positionVsMedianPct.toFixed(1).replace(".", ",") + " %)";
    } else if (positionVsMedianPct >= 5) {
      positionLabel = "Virš K_med (+" + positionVsMedianPct.toFixed(1).replace(".", ",") + " %)";
    }

    return {
      externalCount: count,
      totalCount: allShops.length,
      selfShop,
      min,
      avg,
      median,
      max,
      shopRows,
      positionVsMedianPct,
      positionLabel,
    };
  }

  /**
   * Computes market-estimated tiers for any of the 19 catalog products (for non-exact configs/products).
   */
  function computeMarketTiers(shopsData, productMeta, ctx) {
    const presets = productMeta.presets || [10, 50, 100, 250, 500];
    const tech = ctx.tech || productMeta.defaultTech || "digital";
    const techObj = TECHNOLOGIES[tech] || TECHNOLOGIES.digital;

    return presets.map((qty) => {
      const bm = computeMarketBenchmark(shopsData, productMeta.id, { ...ctx, qty, tech });
      const basePrice = bm.median;
      const isOffset = tech === "offset" || (productMeta.technologies.includes("offset") && qty >= 2000 && tech !== "silkscreen");
      return {
        volume: qty,
        basePrice,
        productionType: isOffset ? "Ofsetinė" : techObj.label.split(" ")[0],
        leadTime: isOffset ? "3–4 d. d." : techObj.leadTime,
        confidence: CONFIDENCE.MARKET,
        interpolated: false,
      };
    });
  }

  /**
   * Estimates 3D UV A3 sheet add-on price from exact 3d-uv-lakavimas.json table (61 mic default).
   */
  function estimateUv3dAddonFromSheets(uvData, itemQty, itemsPerA3, thicknessId) {
    const uvComp = computeUv3dProduct(uvData, thicknessId || "61mic");
    const sheets = Math.max(5, Math.ceil(itemQty / Math.max(1, itemsPerA3 || 2)));
    const maxVol = uvComp.tiers[uvComp.tiers.length - 1].volume;
    if (sheets <= maxVol) {
      const res = interpolateTier(uvComp.tiers, sheets);
      if (!res.error && res.tier) return res.tier.basePrice;
    }
    const last = uvComp.tiers[uvComp.tiers.length - 1];
    return round2((last.basePrice / last.volume) * sheets);
  }

  function interpolateTier(tiers, rawQty) {
    const qty = Math.round(Number(rawQty));
    if (!Number.isFinite(qty) || qty <= 0) {
      return { error: "Įveskite teigiamą sveiką tiražo skaičių." };
    }
    if (!tiers || !tiers.length) {
      return { error: "Nėra bazinių tiražų interpoliacijai." };
    }

    const sorted = tiers.slice().sort((a, b) => a.volume - b.volume);
    const exact = sorted.find((t) => t.volume === qty);
    if (exact) return { exact: true, tier: exact };

    const minVol = sorted[0].volume;
    const maxVol = sorted[sorted.length - 1].volume;
    if (qty < minVol || qty > maxVol) {
      return {
        error: "Įveskite tarpinį kiekį nuo " + formatInt(minVol) + " iki " + formatInt(maxVol) + ".",
      };
    }

    let lower = sorted[0];
    let upper = sorted[sorted.length - 1];
    for (let i = 0; i < sorted.length - 1; i++) {
      if (qty > sorted[i].volume && qty < sorted[i + 1].volume) {
        lower = sorted[i];
        upper = sorted[i + 1];
        break;
      }
    }

    const ratio = (qty - lower.volume) / (upper.volume - lower.volume);
    const basePrice = round2(lower.basePrice + ratio * (upper.basePrice - lower.basePrice));

    const result = {
      volume: qty,
      basePrice,
      confidence: upper.confidence || lower.confidence || CONFIDENCE.EXACT,
      interpolated: true,
      interpolatedFrom: [lower.volume, upper.volume],
    };

    if (upper.productionType || lower.productionType) {
      if (upper.offsetFrom != null) {
        const isOffset = qty >= upper.offsetFrom;
        result.productionType = isOffset ? "Ofsetinė" : "Skaitmeninė";
        result.leadTime = isOffset ? "3–4 d. d." : "1–2 d. d.";
        result.offsetFrom = upper.offsetFrom;
      } else {
        result.productionType = upper.productionType || lower.productionType;
        result.leadTime = upper.leadTime || lower.leadTime;
      }
    }
    if (upper.uvLabel) result.uvLabel = upper.uvLabel;

    return { exact: false, tier: result };
  }

  function evaluatePricing(basePrice, volume, settings) {
    const coeff = Math.max(0.1, Number(settings.coeff) || 1);
    const discountPct = Math.max(0, Math.min(90, Number(settings.discountPct) || 0));
    const costMode = settings.costMode === "manual" ? "manual" : "pct";
    const costPct = Math.max(0, Math.min(200, Number(settings.costPct) ?? 100));
    const costManual = Math.max(0, Number(settings.costManual) || 0);

    const priceBeforeDiscount = round2(basePrice * coeff);
    const netPrice = round2(priceBeforeDiscount * (1 - discountPct / 100));
    const vatAmount = round2(netPrice * VAT_RATE);
    const grossPrice = round2(netPrice + vatAmount);
    const unitNet = volume > 0 ? netPrice / volume : 0;

    const cost = costMode === "manual" ? round2(costManual) : round2(basePrice * (costPct / 100));
    const marginEur = round2(netPrice - cost);
    const marginPct =
      netPrice > 0 ? round1((marginEur / netPrice) * 100) : cost > 0 ? -100 : 0;

    const isBelowCost = netPrice + 0.0001 < cost;
    const isLowMargin = !isBelowCost && cost > 0 && marginPct > 0 && marginPct < 15;

    return {
      basePrice: round2(basePrice),
      priceBeforeDiscount,
      netPrice,
      vatAmount,
      grossPrice,
      unitNet,
      cost,
      marginEur,
      marginPct,
      isBelowCost,
      isLowMargin,
    };
  }

  function formatInt(num) {
    return String(Math.round(Number(num))).replace(/\B(?=(\d{3})+(?!\d))/g, "\u00a0");
  }

  function formatEur(num, decimals) {
    const d = decimals == null ? 2 : decimals;
    return (
      Number(num)
        .toFixed(d)
        .replace(".", ",")
        .replace(/\B(?=(\d{3})+(?!\d))/g, "\u00a0") + "\u00a0€"
    );
  }

  function formatUnitEur(unitPrice) {
    const val = Number(unitPrice);
    if (val === 0) return formatEur(0, 2);
    const rounded3 = Math.round(val * 1000);
    const needs3 = val < 1 && rounded3 % 10 !== 0;
    return formatEur(val, needs3 ? 3 : 2);
  }

  function buildClientOfferText(ctx) {
    const lines = ["Pasiūlymas — UAB „Indigo projektai“ (Indigo PRO)", ""];
    lines.push("Gaminys: " + ctx.productTitle);
    if (ctx.specLines && ctx.specLines.length) {
      for (const s of ctx.specLines) lines.push(s);
    }
    lines.push(
      "Tiražas: " +
        formatInt(ctx.volume) +
        " " +
        (ctx.unitLabel || "vnt.") +
        (ctx.interpolated ? " (interpoliuotas kiekis)" : "")
    );
    if (ctx.leadTime) {
      lines.push("Gamybos terminas: " + ctx.leadTime);
    }
    lines.push("");
    lines.push("Kaina be PVM: " + formatEur(ctx.pricing.netPrice));
    lines.push("PVM (21 %): " + formatEur(ctx.pricing.vatAmount));
    lines.push("Kaina su PVM: " + formatEur(ctx.pricing.grossPrice));
    lines.push(
      "Vieneto kaina be PVM: " +
        formatUnitEur(ctx.pricing.unitNet) +
        " / " +
        (ctx.unitLabel === "lapų" ? "lapas" : "vnt.")
    );
    return lines.join("\n");
  }

  root.IndigoEngine = {
    VAT_RATE,
    CONFIDENCE,
    TECHNOLOGIES,
    FOIL_PRODUCTS,
    CATALOG_PRODUCTS,
    PARAM_LABELS,
    FORMAT_META,
    VALUE_LABELS,
    round2,
    round1,
    normalizeVal,
    getItemVal,
    getValueLabel,
    getFoilTiers,
    reconcileFoilSelection,
    getFoilOptionGroups,
    computeStandardProduct,
    computeUv3dProduct,
    estimateShopPriceForProduct,
    computeMarketBenchmark,
    computeMarketTiers,
    estimateUv3dAddonFromSheets,
    interpolateTier,
    evaluatePricing,
    formatInt,
    formatEur,
    formatUnitEur,
    buildClientOfferText,
  };
})(typeof window !== "undefined" ? window : globalThis);
