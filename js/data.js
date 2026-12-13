/**
 * Market Data Layer (10 Lithuanian print shops) and full Indigo PRO service/product catalog.
 * Exposed via window.IndigoData for zero-dependency file:// and HTTP compatibility.
 */
(function (global) {
  "use strict";

  const STORAGE_KEYS = {
    COMPETITORS: "indigo_pro_competitors_v3",
    HISTORY: "indigo_pro_quote_history_v1",
    SETTINGS: "indigo_pro_calc_settings_v1"
  };

  const VAT_RATE = 0.21;

  const CATEGORIES = [
    { id: "all", name: "Visi gaminiai" },
    { id: "print", name: "Spaudos gaminiai" },
    { id: "outdoor", name: "Lauko reklama (m²)" }
  ];

  const TECHNOLOGIES = {
    digital: {
      id: "digital",
      name: "Skaitmeninė spauda",
      shortDesc: "Greita gamyba, maži / vidutiniai tiražai",
      badge: "Greita 1–2 d. d."
    },
    offset: {
      id: "offset",
      name: "Ofsetinė spauda",
      shortDesc: "Dideli tiražai, žemiausia vnt. kaina",
      badge: "Dideliems tiražams"
    },
    wide_format: {
      id: "wide_format",
      name: "Plačiaformatė spauda",
      shortDesc: "Dideli formatai, tentai, drobė, plėvelės (m²)",
      badge: "Plačiaformatė / m²"
    },
    silkscreen: {
      id: "silkscreen",
      name: "Šilkografija",
      shortDesc: "Sodrios spalvos, spec. paviršiai ir dažai",
      badge: "Speciali spauda"
    }
  };

  const CORE_SERVICES_INFO = [
    { id: "digital", name: "Skaitmeninė spauda", actionType: "tech", target: "digital", desc: "Greita gamyba, maži ir vidutiniai tiražai" },
    { id: "offset", name: "Ofsetinė spauda", actionType: "tech", target: "offset", desc: "Optimalu dideliems tiražams (nuo 500–1000 vnt.)" },
    { id: "wide_format", name: "Plačiaformatė spauda", actionType: "tech", target: "wide_format", desc: "Dideli plakatai, tentai, drobė, lipdukai (m²)" },
    { id: "silkscreen", name: "Šilkografija", actionType: "tech", target: "silkscreen", desc: "Prestižinė spauda, sodrūs Pantone / balti dažai" },
    { id: "uv3d", name: "Iškilusis 3D UV lakas", actionType: "finish", target: "uv3d", desc: "Reljefinis iškilusis lakas ir akcentai" },
    { id: "plotter_cutting", name: "Lipnių plėvelių pjaustymas", actionType: "product", target: "plotter_cutting", desc: "Ploteriavimas pagal kontūrą ir vitrinų grafika" }
  ];

  const PRODUCTS = {
    // --- SPAUDOS GAMINIAI ---
    cards: {
      id: "cards",
      category: "print",
      unitMode: "vnt",
      name: "Vizitinės kortelės",
      icon: "VK",
      shortDesc: "Standartinės, dvipusės, per 24 val.",
      dimsHint: "90 × 50 mm arba 85 × 55 mm",
      variantLabel: "Kortelių tipas",
      defaultPresets: [100, 200, 300, 500, 1000],
      defaultQty: 100,
      defaultSides: "4+4",
      allowDoubleSides: true,
      allowedTechnologies: ["digital", "offset", "silkscreen"],
      defaultTechnology: "digital",
      defaultPaperId: "coated_300",
      designFee: 10.0,
      variants: [
        { id: "standard", name: "Standartinės (4+0)", factor: 1.0, recommendedSides: "4+0" },
        { id: "double", name: "Dvipusės (4+4)", factor: 1.0, recommendedSides: "4+4" },
        { id: "premium", name: "Premium (350–400 g/m²)", factor: 1.45, recommendedSides: "4+4" },
        { id: "urgent24", name: "Ekspres per 24 val.", factor: 1.0, recommendedSides: "4+4", autoUrgent: true }
      ]
    },
    posters: {
      id: "posters",
      category: "print",
      unitMode: "hybrid",
      name: "Plakatai",
      icon: "PL",
      shortDesc: "A3, A2, A1, A0 ir dideli (m²)",
      dimsHint: "Skaitmeninė (A3) ir plačiaformatė spauda",
      variantLabel: "Plakato formatas",
      defaultPresets: [10, 50, 100, 200, 500, 1000, 5000, 10000],
      defaultQty: 10,
      defaultWidthCm: 70,
      defaultHeightCm: 100,
      areaPresets: [
        { label: "70 × 100 cm", w: 70, h: 100 },
        { label: "100 × 140 cm", w: 100, h: 140 },
        { label: "120 × 180 cm", w: 120, h: 180 }
      ],
      defaultSides: "4+0",
      allowDoubleSides: false,
      allowedTechnologies: ["digital", "wide_format", "offset"],
      defaultTechnology: "wide_format",
      defaultPaperId: "thin_130",
      designFee: 15.0,
      variants: [
        { id: "A3", name: "A3 (297 × 420 mm)", factor: 1.0, useArea: false },
        { id: "A2", name: "A2 (420 × 594 mm)", factor: 2.85, useArea: false },
        { id: "A1", name: "A1 (594 × 841 mm)", factor: 5.2, useArea: false },
        { id: "A0", name: "A0 (841 × 1189 mm)", factor: 8.6, useArea: false },
        { id: "custom_m2", name: "Didelis / nestandartinis (m²)", factor: 1.0, useArea: true }
      ]
    },
    calendars: {
      id: "calendars",
      category: "print",
      unitMode: "vnt",
      name: "Kalendoriai (2027 m.)",
      icon: "KL",
      shortDesc: "Sieniniai, staliniai, 2027 m. kolekcija",
      dimsHint: "Įskaitant 2027 metų kalendorių gamybą",
      variantLabel: "Kalendoriaus tipas",
      defaultPresets: [10, 25, 50, 100, 250, 500],
      defaultQty: 50,
      defaultSides: "4+0",
      allowDoubleSides: true,
      allowedTechnologies: ["offset", "digital"],
      defaultTechnology: "digital",
      defaultPaperId: "coated_300",
      designFee: 25.0,
      variants: [
        { id: "wall_2027_3part", name: "Sieninis 3 dalių (2027 m.)", factor: 1.0, recommendedSides: "4+0" },
        { id: "wall_2027_1part", name: "Sieninis 1 dalies (2027 m.)", factor: 0.78, recommendedSides: "4+0" },
        { id: "desk_2027", name: "Stalinis vartomas (2027 m.)", factor: 0.85, recommendedSides: "4+4" },
        { id: "pocket_2027", name: "Kišeninis (2027 m.)", factor: 0.14, recommendedSides: "4+4" }
      ]
    },
    catalogs: {
      id: "catalogs",
      category: "print",
      unitMode: "vnt",
      name: "Katalogai",
      icon: "KT",
      shortDesc: "Daugiasluoksniai, kabėmis arba PUR",
      dimsHint: "16–64 psl. · Segimas arba klijavimas PUR",
      variantLabel: "Katalogo formatas ir įrišimas",
      defaultPresets: [25, 50, 100, 250, 500, 1000],
      defaultQty: 50,
      defaultSides: "4+4",
      allowDoubleSides: true,
      hasPages: true,
      pageOptions: [16, 24, 32, 48, 64],
      defaultPages: 24,
      allowedTechnologies: ["digital", "offset"],
      defaultTechnology: "digital",
      defaultPaperId: "thin_130",
      designFee: 35.0,
      variants: [
        { id: "A5", name: "A5 segtas kabėmis", factor: 1.0 },
        { id: "A4", name: "A4 segtas kabėmis", factor: 1.52 },
        { id: "A4_pur", name: "A4 klijuotas PUR", factor: 1.88 }
      ]
    },
    booklets: {
      id: "booklets",
      category: "print",
      unitMode: "vnt",
      name: "Bukletai",
      icon: "BK",
      shortDesc: "Segti kabėmis (8–24 psl.)",
      dimsHint: "Reprezentaciniai įmonių ir renginių bukletai",
      variantLabel: "Bukleto formatas",
      defaultPresets: [25, 50, 100, 250, 500, 1000],
      defaultQty: 100,
      defaultSides: "4+4",
      allowDoubleSides: true,
      hasPages: true,
      pageOptions: [8, 12, 16, 20, 24],
      defaultPages: 12,
      allowedTechnologies: ["digital", "offset"],
      defaultTechnology: "digital",
      defaultPaperId: "thin_130",
      designFee: 25.0,
      variants: [
        { id: "A5", name: "A5 (148 × 210 mm)", factor: 0.9 },
        { id: "A4", name: "A4 (210 × 297 mm)", factor: 1.35 },
        { id: "sq_210", name: "Kvadratinis (210 × 210 mm)", factor: 1.28 }
      ]
    },
    folded_flyers: {
      id: "folded_flyers",
      category: "print",
      unitMode: "vnt",
      name: "Lankstinukai",
      icon: "LN",
      shortDesc: "Su bigavimu / 1–2 lenkimais",
      dimsHint: "A4 → DL, A4 → A5, A3 → A4 sulankstymas",
      variantLabel: "Lankstinuko formatas",
      defaultPresets: [100, 200, 300, 500, 1000, 2000, 5000, 10000],
      defaultQty: 100,
      defaultSides: "4+4",
      allowDoubleSides: true,
      allowedTechnologies: ["digital", "offset"],
      defaultTechnology: "digital",
      defaultPaperId: "thin_130",
      designFee: 20.0,
      variants: [
        { id: "A4_to_A5", name: "A4 → A5 (1 lenkimas)", factor: 1.0 },
        { id: "A4_to_DL", name: "A4 → DL (2 lenkimai, Z/C)", factor: 1.14 },
        { id: "A3_to_A4", name: "A3 → A4 (1 lenkimas)", factor: 1.62 }
      ]
    },
    flyers: {
      id: "flyers",
      category: "print",
      unitMode: "vnt",
      name: "Skrajutės",
      icon: "SK",
      shortDesc: "A6, DL, A5, A4 formatai",
      dimsHint: "Greita reklaminė spauda be lenkimo",
      variantLabel: "Skrajutės formatas",
      defaultPresets: [100, 200, 300, 500, 1000, 2000, 5000, 10000],
      defaultQty: 100,
      defaultSides: "4+4",
      allowDoubleSides: true,
      allowedTechnologies: ["digital", "offset"],
      defaultTechnology: "digital",
      defaultPaperId: "thin_130",
      designFee: 15.0,
      variants: [
        { id: "A6", name: "A6 (105 × 148 mm)", factor: 1.0 },
        { id: "DL", name: "DL (99 × 210 mm)", factor: 1.18 },
        { id: "A5", name: "A5 (148 × 210 mm)", factor: 1.55 },
        { id: "A4", name: "A4 (210 × 297 mm)", factor: 2.35 }
      ]
    },
    letterheads: {
      id: "letterheads",
      category: "print",
      unitMode: "vnt",
      name: "Firminiai blankai",
      icon: "FB",
      shortDesc: "A4 / A5 ofsetiniam popieriui",
      dimsHint: "Tinka lazeriniams ir rašaliniams spausdintuvams",
      variantLabel: "Blanko formatas",
      defaultPresets: [100, 200, 300, 500, 1000, 2000, 5000, 10000],
      defaultQty: 100,
      defaultSides: "4+0",
      allowDoubleSides: true,
      allowedTechnologies: ["digital", "offset"],
      defaultTechnology: "digital",
      defaultPaperId: "offset_90",
      designFee: 12.0,
      variants: [
        { id: "A4_90", name: "A4 (90 g/m² ofsetinis)", factor: 1.0 },
        { id: "A4_120", name: "A4 (120 g/m² premium)", factor: 1.18 },
        { id: "A5_90", name: "A5 (90 g/m²)", factor: 0.68 }
      ]
    },
    postcards: {
      id: "postcards",
      category: "print",
      unitMode: "vnt",
      name: "Atvirukai",
      icon: "AT",
      shortDesc: "A6, DL, A5 ant storo kartono",
      dimsHint: "300–350 g/m² arba tekstūrinis popierius",
      variantLabel: "Atviruko formatas",
      defaultPresets: [25, 50, 100, 250, 500],
      defaultQty: 100,
      defaultSides: "4+4",
      allowDoubleSides: true,
      allowedTechnologies: ["digital", "offset", "silkscreen"],
      defaultTechnology: "digital",
      defaultPaperId: "coated_300",
      designFee: 15.0,
      variants: [
        { id: "A6", name: "A6 (105 × 148 mm)", factor: 1.0 },
        { id: "DL", name: "DL (99 × 210 mm)", factor: 1.15 },
        { id: "A5", name: "A5 (148 × 210 mm)", factor: 1.42 }
      ]
    },
    invitations: {
      id: "invitations",
      category: "print",
      unitMode: "vnt",
      name: "Kvietimai",
      icon: "KV",
      shortDesc: "Šventiniai, verslo, sulenkti",
      dimsHint: "Galimas dekoratyvinis popierius ir 3D UV lakas",
      variantLabel: "Kvietimo tipas",
      defaultPresets: [20, 50, 100, 200, 500],
      defaultQty: 50,
      defaultSides: "4+4",
      allowDoubleSides: true,
      allowedTechnologies: ["digital", "silkscreen", "offset"],
      defaultTechnology: "digital",
      defaultPaperId: "cardboard_textured",
      designFee: 18.0,
      variants: [
        { id: "std_A6", name: "Vienos dalies (A6 / DL)", factor: 1.0 },
        { id: "folded_A5", name: "Sulenktas A5 → A6 (su bigu)", factor: 1.45 },
        { id: "luxury", name: "Prabangus (storas / spec. apdaila)", factor: 1.85 }
      ]
    },
    notepads: {
      id: "notepads",
      category: "print",
      unitMode: "vnt",
      name: "Užrašų lapeliai",
      icon: "UL",
      shortDesc: "Blokeliai po 50 lapų ir kubai",
      dimsHint: "Klijuoti viršuje su kartono nugarėle",
      variantLabel: "Blokelio formatas",
      defaultPresets: [50, 100, 250, 500, 1000],
      defaultQty: 100,
      defaultSides: "4+0",
      allowDoubleSides: false,
      allowedTechnologies: ["offset", "digital"],
      defaultTechnology: "offset",
      defaultPaperId: "offset_90",
      designFee: 12.0,
      variants: [
        { id: "A6_50", name: "A6 blokelis (50 lapų)", factor: 1.0 },
        { id: "A5_50", name: "A5 blokelis (50 lapų)", factor: 1.58 },
        { id: "cube_90", name: "Užrašų kubas 90×90 mm (400 l.)", factor: 2.65 }
      ]
    },
    stickers: {
      id: "stickers",
      category: "print",
      unitMode: "vnt",
      name: "Lipdukai",
      icon: "LP",
      shortDesc: "Popieriniai, PVC, figūriniai",
      dimsHint: "Stačiakampiai arba kontūrinis pjovimas",
      variantLabel: "Lipdukų tipas",
      defaultPresets: [50, 100, 250, 500, 1000],
      defaultQty: 100,
      defaultSides: "4+0",
      allowDoubleSides: false,
      allowedTechnologies: ["digital", "wide_format", "silkscreen"],
      defaultTechnology: "digital",
      defaultPaperId: "coated_300",
      designFee: 10.0,
      variants: [
        { id: "paper", name: "Popieriniai lipdukai", factor: 1.0 },
        { id: "pvc", name: "PVC drėgmei atsparūs", factor: 1.5 },
        { id: "contour", name: "Apvalūs / figūriniai (kontūriniai)", factor: 1.35 }
      ]
    },
    canvas: {
      id: "canvas",
      category: "print",
      unitMode: "m2",
      name: "Spauda ant drobės",
      icon: "DR",
      shortDesc: "Fotonuotraukos ir paveikslai (m²)",
      dimsHint: "Įveskite plotį ir aukštį – kaina pagal m²",
      variantLabel: "Drobės paruošimas",
      defaultPresets: [1, 2, 5, 10],
      defaultQty: 1,
      defaultWidthCm: 60,
      defaultHeightCm: 90,
      areaPresets: [
        { label: "40 × 60 cm", w: 40, h: 60 },
        { label: "60 × 90 cm", w: 60, h: 90 },
        { label: "80 × 120 cm", w: 80, h: 120 }
      ],
      defaultSides: "4+0",
      allowDoubleSides: false,
      allowedTechnologies: ["wide_format"],
      defaultTechnology: "wide_format",
      defaultPaperId: "outdoor_std",
      designFee: 12.0,
      variants: [
        { id: "framed_3cm", name: "Drobė ant 3 cm medinio porėmio", factor: 1.0 },
        { id: "roll_only", name: "Spauda ant drobės (be porėmio)", factor: 0.65 }
      ]
    },
    uv3d_service: {
      id: "uv3d_service",
      category: "print",
      unitMode: "vnt",
      name: "3D UV lakavimas (A3)",
      icon: "UV",
      shortDesc: "Iškilusis lakas 22–100 mic (5–1000 A3)",
      dimsHint: "A3 formatas · iki 10 % dengimo · iš 1 pusės · popierius iki 0,45 mm",
      variantLabel: "Lako storis (mikronai)",
      defaultPresets: [5, 10, 25, 50, 100, 200, 300, 500, 1000],
      defaultQty: 100,
      defaultSides: "4+0",
      allowDoubleSides: false,
      allowedTechnologies: ["digital", "silkscreen"],
      defaultTechnology: "digital",
      defaultPaperId: "coated_300",
      designFee: 10.0,
      variants: [
        { id: "22mic", name: "22 mic („šilkografinis“)", factor: 0.72 },
        { id: "36mic", name: "36 mic", factor: 0.9 },
        { id: "61mic", name: "61 mic (standartinis 3D)", factor: 1.0 },
        { id: "80mic", name: "80 mic (sustiprintas 3D)", factor: 1.24 },
        { id: "100mic", name: "100 mic (maksimalus 3D)", factor: 1.5 }
      ]
    },

    // --- LAUKO REKLAMA (m²) ---
    banners: {
      id: "banners",
      category: "outdoor",
      unitMode: "m2",
      name: "Tentų spausdinimas",
      icon: "TN",
      shortDesc: "PVC tentai, Mesh, su žiedais (m²)",
      dimsHint: "Lauko tentai · automatinis m² skaičiavimas",
      variantLabel: "Tento medžiaga",
      defaultPresets: [1, 2, 5, 10],
      defaultQty: 1,
      defaultWidthCm: 300,
      defaultHeightCm: 100,
      areaPresets: [
        { label: "200 × 100 cm", w: 200, h: 100 },
        { label: "300 × 100 cm", w: 300, h: 100 },
        { label: "400 × 200 cm", w: 400, h: 200 }
      ],
      defaultSides: "4+0",
      allowDoubleSides: true,
      allowedTechnologies: ["wide_format"],
      defaultTechnology: "wide_format",
      defaultPaperId: "outdoor_std",
      designFee: 20.0,
      variants: [
        { id: "pvc_510", name: "Lietas PVC tentas 510 g/m² (su žiedais)", factor: 1.0, recommendedSides: "4+0" },
        { id: "mesh", name: "Tinklinis tentas Mesh (vėjui laidus)", factor: 1.12, recommendedSides: "4+0" },
        { id: "blockout", name: "Dvipusis tentas Blockout (4+4)", factor: 1.55, recommendedSides: "4+4" }
      ]
    },
    flags: {
      id: "flags",
      category: "outdoor",
      unitMode: "m2",
      name: "Vėliavų spausdinimas",
      icon: "VL",
      shortDesc: "Reklaminės ir paplūdimio (m²)",
      dimsHint: "Sublimacinė plačiaformatė spauda ant poliesterio",
      variantLabel: "Vėliavos tipas",
      defaultPresets: [1, 2, 5, 10],
      defaultQty: 2,
      defaultWidthCm: 100,
      defaultHeightCm: 200,
      areaPresets: [
        { label: "100 × 150 cm", w: 100, h: 150 },
        { label: "100 × 200 cm", w: 100, h: 200 },
        { label: "150 × 300 cm", w: 150, h: 300 }
      ],
      defaultSides: "4+0",
      allowDoubleSides: false,
      allowedTechnologies: ["wide_format", "silkscreen"],
      defaultTechnology: "wide_format",
      defaultPaperId: "outdoor_std",
      designFee: 18.0,
      variants: [
        { id: "classic_115", name: "Reklaminė vėliava (115 g/m²)", factor: 1.0 },
        { id: "beach_flag", name: "Paplūdimio vėliava (spaudinys)", factor: 1.25 }
      ]
    },
    vinyl_stickers: {
      id: "vinyl_stickers",
      category: "outdoor",
      unitMode: "m2",
      name: "Viniliniai lipdukai",
      icon: "VN",
      shortDesc: "Vitrinoms, autotransportui (m²)",
      dimsHint: "Atsparūs UV ir drėgmei · skaičiuojama pagal m²",
      variantLabel: "Vinilinės plėvelės tipas",
      defaultPresets: [1, 2, 5, 10],
      defaultQty: 1,
      defaultWidthCm: 150,
      defaultHeightCm: 100,
      areaPresets: [
        { label: "100 × 100 cm", w: 100, h: 100 },
        { label: "150 × 100 cm", w: 150, h: 100 },
        { label: "200 × 150 cm", w: 200, h: 150 }
      ],
      defaultSides: "4+0",
      allowDoubleSides: false,
      allowedTechnologies: ["wide_format", "silkscreen"],
      defaultTechnology: "wide_format",
      defaultPaperId: "outdoor_std",
      designFee: 15.0,
      variants: [
        { id: "pvc_std", name: "Blizgi / matinė PVC plėvelė", factor: 1.0 },
        { id: "one_way", name: "One Way Vision (perforuota vitrinoms)", factor: 1.38 },
        { id: "cast_auto", name: "Lieta automobilinė plėvelė", factor: 1.65 }
      ]
    },
    plotter_cutting: {
      id: "plotter_cutting",
      category: "outdoor",
      unitMode: "m2",
      name: "Lipnių plėvelių pjaustymas",
      icon: "PT",
      shortDesc: "Ploteriavimas, raidės, kontūrai (m²)",
      dimsHint: "Spalvota Oracal / šerkšno plėvelė pagal m²",
      variantLabel: "Ploteriavimo būdas",
      defaultPresets: [1, 2, 5, 10],
      defaultQty: 1,
      defaultWidthCm: 100,
      defaultHeightCm: 100,
      areaPresets: [
        { label: "100 × 50 cm", w: 100, h: 50 },
        { label: "100 × 100 cm", w: 100, h: 100 },
        { label: "200 × 100 cm", w: 200, h: 100 }
      ],
      defaultSides: "4+0",
      allowDoubleSides: false,
      allowedTechnologies: ["wide_format"],
      defaultTechnology: "wide_format",
      defaultPaperId: "outdoor_std",
      designFee: 15.0,
      variants: [
        { id: "oracal_color", name: "Spalvota „Oracal“ su perkėlimo juosta", factor: 1.0 },
        { id: "print_cut", name: "Spauda + kontūrinis ploteriavimas", factor: 1.35 },
        { id: "frosted_glass", name: "Matinė / šerkšno stiklo plėvelė", factor: 1.28 }
      ]
    }
  };

  const PAPERS = [
    {
      id: "coated_300",
      appliesTo: "print",
      name: "Kreidinis popierius / kartonas (300–350 g/m²)",
      desc: "Tvirtas matinis arba blizgus kreidinis popierius",
      priceHint: "Bazinis",
      factors: {
        cards: 1.0, flyers: 1.15, posters: 1.08, stickers: 1.0,
        catalogs: 1.12, booklets: 1.12, folded_flyers: 1.15,
        calendars: 1.0, postcards: 1.0, invitations: 0.96,
        letterheads: 1.25, notepads: 1.1
      }
    },
    {
      id: "thin_130",
      appliesTo: "print",
      name: "Kreidinis popierius (130–200 g/m²)",
      desc: "Lankstus kreidinis popierius skrajutėms, plakatams, vidiniams lapams",
      priceHint: "Standartinis",
      factors: {
        cards: 0.94, flyers: 1.0, posters: 1.0, stickers: 0.96,
        catalogs: 1.0, booklets: 1.0, folded_flyers: 1.0,
        calendars: 0.92, postcards: 0.92, invitations: 0.9,
        letterheads: 1.05, notepads: 1.0
      }
    },
    {
      id: "offset_90",
      appliesTo: "print",
      name: "Ofsetinis popierius (80–120 g/m²)",
      desc: "Nepadengtas popierius blankams, užrašų lapeliams ir rašymui",
      priceHint: "Blankams / blokeliams",
      factors: {
        cards: 0.92, flyers: 0.95, posters: 0.95, stickers: 0.96,
        catalogs: 0.96, booklets: 0.96, folded_flyers: 0.95,
        calendars: 0.95, postcards: 0.92, invitations: 0.92,
        letterheads: 1.0, notepads: 1.0
      }
    },
    {
      id: "cardboard_textured",
      appliesTo: "print",
      name: "Dekoratyvinis / tekstūrinis arba ekologiškas popierius",
      desc: "Prabangūs dizainerių popieriai, reljefinė tekstūra, perdirbtas kartonas",
      priceHint: "+28%",
      factors: {
        cards: 1.28, flyers: 1.32, posters: 1.25, stickers: 1.22,
        catalogs: 1.26, booklets: 1.26, folded_flyers: 1.28,
        calendars: 1.22, postcards: 1.28, invitations: 1.25,
        letterheads: 1.32, notepads: 1.24
      }
    },
    {
      id: "outdoor_std",
      appliesTo: "outdoor",
      name: "Standartinė lauko / plačiaformatė medžiaga",
      desc: "Optimalus atsparumas ir kokybė pagal pasirinktą gaminį",
      priceHint: "Bazinis",
      factors: { banners: 1.0, flags: 1.0, vinyl_stickers: 1.0, plotter_cutting: 1.0, canvas: 1.0, posters: 1.0 }
    },
    {
      id: "outdoor_uv",
      appliesTo: "outdoor",
      name: "Sustiprinta medžiaga su UV apsauga",
      desc: "Ilgesniam lauko tarnavimui ir apsaugai nuo blukimo bei įbrėžimų",
      priceHint: "+22%",
      factors: { banners: 1.22, flags: 1.2, vinyl_stickers: 1.24, plotter_cutting: 1.18, canvas: 1.18, posters: 1.22 }
    }
  ];

  const FINISHES = [
    {
      id: "laminate",
      name: "Matinis arba blizgus laminavimas",
      desc: "Apsauga nuo nusidėvėjimo, drėgmės ir UV",
      baseFee: 3.0,
      per100Extra: 2.0,
      perM2Extra: 3.5
    },
    {
      id: "uv3d",
      name: "Iškilusis 3D UV lakas",
      desc: "Indigo PRO specialioji reljefinė apdaila",
      baseFee: 8.0,
      per100Extra: 3.5,
      perM2Extra: 8.0
    },
    {
      id: "round_cut",
      name: "Kampų apvalinimas / kirtimas / žiedavimas",
      desc: "Individuali forma, užapvalinti kampai arba papildomi žiedai / bigavimas",
      baseFee: 3.5,
      per100Extra: 1.5,
      perM2Extra: 2.5
    }
  ];

  const DELIVERY_METHODS = {
    kaunas: {
      id: "kaunas",
      name: "Nemokamas atsiėmimas arba pristatymas Kaune",
      shortName: "Kaune (0 €)",
      feeNet: 0.0
    },
    parcel: {
      id: "parcel",
      name: "Pristatymas paštomatu į kitus Lietuvos miestus",
      shortName: "Paštomatas (+3,50 €)",
      feeNet: 3.5
    },
    courier: {
      id: "courier",
      name: "Pristatymas kurjeriu į kitus Lietuvos miestus",
      shortName: "Kurjeris (+5,50 €)",
      feeNet: 5.5
    }
  };

  /**
   * Default competitor database calibrated from the 10 Lithuanian print shops (be PVM).
   */
  const DEFAULT_COMPETITORS = [
    {
      id: "sirma",
      name: "Sirma (UAB „Sirma“)",
      city: "Kaunas",
      website: "https://www.sirma.lt",
      sourceType: "Viešas kainoraštis (Kaunas)",
      active: true,
      minOrder: 8.0,
      rushMultiplier: 1.25,
      laminationFee: 5.0,
      rates: {
        cards100_1: 9.0,
        cards100_2: 15.0,
        cards500_2: 40.0,
        flyers100_1: 15.0,
        flyers1000_2: 85.0,
        posterA3: 2.1,
        stickerPaper100: 11.0,
        brochureA5_unit50: 1.65,
        calendar2027_3part: 3.8,
        letterhead100: 16.0,
        notepad50_100: 68.0,
        bannerM2: 14.0,
        vinylM2: 17.5,
        canvasM2: 34.0,
        flagM2: 22.0,
        plotterM2: 19.0
      }
    },
    {
      id: "greenprints",
      name: "Green Prints (UAB „Green prints“)",
      city: "Kaunas",
      website: "https://www.greenprints.lt",
      sourceType: "Dinaminė skaičiuoklė / rinkos įvertis",
      active: true,
      minOrder: 9.0,
      rushMultiplier: 1.25,
      laminationFee: 4.0,
      rates: {
        cards100_1: 11.5,
        cards100_2: 16.5,
        cards500_2: 34.0,
        flyers100_1: 16.0,
        flyers1000_2: 74.0,
        posterA3: 2.0,
        stickerPaper100: 10.5,
        brochureA5_unit50: 1.7,
        calendar2027_3part: 3.9,
        letterhead100: 17.0,
        notepad50_100: 66.0,
        bannerM2: 13.5,
        vinylM2: 17.0,
        canvasM2: 33.0,
        flagM2: 21.5,
        plotterM2: 18.5
      }
    },
    {
      id: "skaitmena",
      name: "Skaitmena (UAB „Unikom“)",
      city: "Kaunas",
      website: "https://www.skaitmena.lt",
      sourceType: "Vieša skaičiuoklė (min. užsakymas 12 €)",
      active: true,
      minOrder: 12.0,
      rushMultiplier: 1.25,
      laminationFee: 4.5,
      rates: {
        cards100_1: 17.0,
        cards100_2: 19.0,
        cards500_2: 32.5,
        flyers100_1: 15.0,
        flyers1000_2: 65.0,
        posterA3: 2.2,
        stickerPaper100: 12.0,
        brochureA5_unit50: 1.75,
        calendar2027_3part: 4.1,
        letterhead100: 17.5,
        notepad50_100: 70.0,
        bannerM2: 13.0,
        vinylM2: 16.5,
        canvasM2: 32.0,
        flagM2: 23.0,
        plotterM2: 18.0
      }
    },
    {
      id: "mangoprint",
      name: "ManGoPrint",
      city: "Kaunas",
      website: "https://www.mangoprint.lt",
      sourceType: "Viešas kainoraštis (Kaunas)",
      active: true,
      minOrder: 5.0,
      rushMultiplier: 1.25,
      laminationFee: 3.0,
      rates: {
        cards100_1: 8.0,
        cards100_2: 14.0,
        cards500_2: 25.0,
        flyers100_1: 13.0,
        flyers1000_2: 68.0,
        posterA3: 1.5,
        stickerPaper100: 8.0,
        brochureA5_unit50: 1.5,
        calendar2027_3part: 3.3,
        letterhead100: 14.0,
        notepad50_100: 56.0,
        bannerM2: 11.5,
        vinylM2: 14.5,
        canvasM2: 29.0,
        flagM2: 19.0,
        plotterM2: 16.0
      }
    },
    {
      id: "tuka",
      name: "TUKA (UAB „Vitae Litera“)",
      city: "Kaunas",
      website: "https://www.tuka.lt",
      sourceType: "Orientacinis rinkos įvertis (individualūs užsakymai)",
      active: true,
      minOrder: 10.0,
      rushMultiplier: 1.25,
      laminationFee: 4.0,
      rates: {
        cards100_1: 11.0,
        cards100_2: 16.0,
        cards500_2: 33.0,
        flyers100_1: 15.0,
        flyers1000_2: 72.0,
        posterA3: 1.9,
        stickerPaper100: 10.5,
        brochureA5_unit50: 1.55,
        calendar2027_3part: 3.6,
        letterhead100: 15.5,
        notepad50_100: 62.0,
        bannerM2: 13.0,
        vinylM2: 16.0,
        canvasM2: 31.0,
        flagM2: 21.0,
        plotterM2: 18.0
      }
    },
    {
      id: "indigoprint",
      name: "INDIGO Print",
      city: "Kaunas",
      website: "https://www.indigoprint.lt",
      sourceType: "Orientacinis rinkos įvertis (individualūs užsakymai)",
      active: true,
      minOrder: 8.0,
      rushMultiplier: 1.25,
      laminationFee: 3.5,
      rates: {
        cards100_1: 10.0,
        cards100_2: 15.5,
        cards500_2: 31.0,
        flyers100_1: 14.0,
        flyers1000_2: 70.0,
        posterA3: 1.8,
        stickerPaper100: 9.5,
        brochureA5_unit50: 1.6,
        calendar2027_3part: 3.5,
        letterhead100: 15.0,
        notepad50_100: 60.0,
        bannerM2: 12.5,
        vinylM2: 15.5,
        canvasM2: 30.0,
        flagM2: 20.0,
        plotterM2: 17.0
      }
    },
    {
      id: "spaudospaslaugos",
      name: "SpaudosPaslaugos.lt",
      city: "Vilnius",
      website: "https://www.spaudospaslaugos.lt",
      sourceType: "Viešas kainoraštis (Vilnius)",
      active: true,
      minOrder: 8.0,
      rushMultiplier: 1.3,
      laminationFee: 4.5,
      rates: {
        cards100_1: 11.5,
        cards100_2: 17.5,
        cards500_2: 38.0,
        flyers100_1: 17.0,
        flyers1000_2: 86.0,
        posterA3: 2.0,
        stickerPaper100: 11.0,
        brochureA5_unit50: 1.75,
        calendar2027_3part: 4.2,
        letterhead100: 18.0,
        notepad50_100: 72.0,
        bannerM2: 14.5,
        vinylM2: 18.0,
        canvasM2: 35.0,
        flagM2: 24.0,
        plotterM2: 20.0
      }
    },
    {
      id: "zuzus",
      name: "Zuzus / ZuzuPrint",
      city: "Vilnius",
      website: "https://www.zuzus.lt",
      sourceType: "Vieša el. parduotuvė (Vilnius)",
      active: true,
      minOrder: 9.0,
      rushMultiplier: 1.25,
      laminationFee: 4.0,
      rates: {
        cards100_1: 12.5,
        cards100_2: 17.0,
        cards500_2: 35.0,
        flyers100_1: 15.5,
        flyers1000_2: 76.0,
        posterA3: 1.85,
        stickerPaper100: 10.5,
        brochureA5_unit50: 1.7,
        calendar2027_3part: 3.9,
        letterhead100: 16.5,
        notepad50_100: 67.0,
        bannerM2: 13.5,
        vinylM2: 16.5,
        canvasM2: 32.5,
        flagM2: 22.0,
        plotterM2: 18.5
      }
    },
    {
      id: "mreklama",
      name: "Mreklama.lt",
      city: "Vilnius",
      website: "https://www.mreklama.lt",
      sourceType: "Savitarnos skaičiuoklė (Vilnius)",
      active: true,
      minOrder: 10.0,
      rushMultiplier: 1.25,
      laminationFee: 4.0,
      rates: {
        cards100_1: 11.0,
        cards100_2: 16.0,
        cards500_2: 33.5,
        flyers100_1: 14.5,
        flyers1000_2: 71.0,
        posterA3: 1.95,
        stickerPaper100: 10.0,
        brochureA5_unit50: 1.65,
        calendar2027_3part: 3.7,
        letterhead100: 16.0,
        notepad50_100: 64.0,
        bannerM2: 12.5,
        vinylM2: 16.0,
        canvasM2: 31.5,
        flagM2: 20.5,
        plotterM2: 17.5
      }
    },
    {
      id: "e-spaustuve",
      name: "e-spaustuve.lt (S. Jokužio sp.)",
      city: "Klaipėda",
      website: "https://www.e-spaustuve.lt",
      sourceType: "Orientacinis rinkos įvertis (Klaipėda)",
      active: true,
      minOrder: 10.0,
      rushMultiplier: 1.3,
      laminationFee: 4.5,
      rates: {
        cards100_1: 12.0,
        cards100_2: 17.5,
        cards500_2: 36.0,
        flyers100_1: 16.0,
        flyers1000_2: 78.0,
        posterA3: 2.1,
        stickerPaper100: 11.5,
        brochureA5_unit50: 1.6,
        calendar2027_3part: 3.85,
        letterhead100: 16.5,
        notepad50_100: 65.0,
        bannerM2: 14.0,
        vinylM2: 17.5,
        canvasM2: 33.5,
        flagM2: 22.5,
        plotterM2: 19.0
      }
    }
  ];

  function clone(obj) {
    return JSON.parse(JSON.stringify(obj));
  }

  function mergeWithDefaults(list) {
    const defaultById = {};
    DEFAULT_COMPETITORS.forEach((d) => {
      defaultById[d.id] = d;
    });
    const fallbackRates = DEFAULT_COMPETITORS[5].rates; // median-like baseline
    return list.map((item) => {
      const def = defaultById[item.id];
      const mergedRates = Object.assign({}, fallbackRates, def ? def.rates : {}, item.rates || {});
      return Object.assign({}, def || {}, item, { rates: mergedRates });
    });
  }

  function loadCompetitors() {
    try {
      const raw = global.localStorage.getItem(STORAGE_KEYS.COMPETITORS);
      if (!raw) return clone(DEFAULT_COMPETITORS);
      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed) || parsed.length === 0) return clone(DEFAULT_COMPETITORS);
      return mergeWithDefaults(parsed);
    } catch (_err) {
      return clone(DEFAULT_COMPETITORS);
    }
  }

  function saveCompetitors(list) {
    try {
      global.localStorage.setItem(STORAGE_KEYS.COMPETITORS, JSON.stringify(list));
    } catch (_err) {
      // Ignore storage quota errors cleanly
    }
  }

  function resetCompetitors() {
    const fresh = clone(DEFAULT_COMPETITORS);
    saveCompetitors(fresh);
    return fresh;
  }

  function loadHistory() {
    try {
      const raw = global.localStorage.getItem(STORAGE_KEYS.HISTORY);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch (_err) {
      return [];
    }
  }

  function saveHistory(items) {
    try {
      global.localStorage.setItem(STORAGE_KEYS.HISTORY, JSON.stringify(items));
    } catch (_err) {
      // Ignore storage quota errors cleanly
    }
  }

  global.IndigoData = {
    STORAGE_KEYS,
    VAT_RATE,
    CATEGORIES,
    TECHNOLOGIES,
    CORE_SERVICES_INFO,
    PRODUCTS,
    PAPERS,
    FINISHES,
    DELIVERY_METHODS,
    DEFAULT_COMPETITORS,
    clone,
    loadCompetitors,
    saveCompetitors,
    resetCompetitors,
    loadHistory,
    saveHistory
  };
})(window);
