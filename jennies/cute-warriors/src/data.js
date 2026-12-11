(function (global) {
  "use strict";
  const NS = (global.CuteWarriors = global.CuteWarriors || {});

  const WARRIORS = [
    {
      id: "luna", name: "Luna", title: "Princess Warrior",
      trait: "crown", swordStyle: "heart",
      bodyColor: "#ff74b7", hairColor: "#ffd166", accentColor: "#fff0f7", swordColor: "#ff4f9a",
      atk: 8, def: 7, spd: 8, maxHp: 120,
      specialName: "Pink Magical Sword Wave",
      specialDesc: "Unleashes a sparkling pink crescent wave across the arena!",
      specialType: "wave",
      costumes: [
        { id: "default", name: "Royal Rose", body: "#ff74b7", accent: "#fff0f7", cost: 0 },
        { id: "starlight", name: "Starlight Gown", body: "#a855f7", accent: "#fef08a", cost: 60 },
        { id: "celestial", name: "Celestial Pearl", body: "#f43f5e", accent: "#ffffff", cost: 110 }
      ],
      swords: [
        { id: "default", name: "Heart Magic Blade", color: "#ff4f9a", glow: "#fbcfe8", cost: 0 },
        { id: "prism", name: "Prism Crystal Edge", color: "#ec4899", glow: "#fde047", cost: 70 },
        { id: "nebula", name: "Nebula Wand-Blade", color: "#c084fc", glow: "#f472b6", cost: 120 }
      ]
    },
    {
      id: "kai", name: "Kai", title: "Brave Little Knight",
      trait: "helmet", swordStyle: "knight",
      bodyColor: "#38bdf8", hairColor: "#92400e", accentColor: "#e0f2fe", swordColor: "#0ea5e9",
      atk: 8, def: 9, spd: 7, maxHp: 135,
      specialName: "Royal Blue Energy Slash",
      specialDesc: "Charges forward with a wide cobalt energy arc!",
      specialType: "slash_wave",
      costumes: [
        { id: "default", name: "Azure Armor", body: "#38bdf8", accent: "#e0f2fe", cost: 0 },
        { id: "paladin", name: "Golden Paladin", body: "#f59e0b", accent: "#fef3c7", cost: 60 },
        { id: "obsidian", name: "Cobalt Vanguard", body: "#1d4ed8", accent: "#93c5fd", cost: 110 }
      ],
      swords: [
        { id: "default", name: "Sky Knight Blade", color: "#0ea5e9", glow: "#bae6fd", cost: 0 },
        { id: "excalibur", name: "Mini Excalibur", color: "#fbbf24", glow: "#fef08a", cost: 70 },
        { id: "aegis", name: "Aegis Runeblade", color: "#2563eb", glow: "#67e8f9", cost: 120 }
      ]
    },
    {
      id: "mochi", name: "Mochi", title: "Round Puff Warrior",
      trait: "mochi", swordStyle: "golden",
      bodyColor: "#fde68a", hairColor: "#fbbf24", accentColor: "#fffbeb", swordColor: "#f59e0b",
      atk: 7, def: 8, spd: 8, maxHp: 130,
      specialName: "Golden Whirlwind Spin",
      specialDesc: "Spins like a golden tornado, hitting enemies repeatedly!",
      specialType: "spin",
      costumes: [
        { id: "default", name: "Honey Mochi", body: "#fde68a", accent: "#fffbeb", cost: 0 },
        { id: "sakura", name: "Sakura Mochi", body: "#fbcfe8", accent: "#ffffff", cost: 50 },
        { id: "matcha", name: "Matcha Puff", body: "#86efac", accent: "#ecfdf5", cost: 100 }
      ],
      swords: [
        { id: "default", name: "Tiny Golden Sword", color: "#f59e0b", glow: "#fef08a", cost: 0 },
        { id: "dango", name: "Sweet Glaze Saber", color: "#fb7185", glow: "#fecdd3", cost: 65 },
        { id: "sun", name: "Sunburst Chibi Blade", color: "#eab308", glow: "#fffbeb", cost: 115 }
      ]
    },
    {
      id: "shadow", name: "Shadow", title: "Cute Phantom Ninja",
      trait: "ninja", swordStyle: "katana",
      bodyColor: "#4c1d95", hairColor: "#1e1b4b", accentColor: "#c084fc", swordColor: "#7c3aed",
      atk: 9, def: 6, spd: 10, maxHp: 112,
      specialName: "Shadow Blink Slash",
      specialDesc: "Teleports behind the opponent for an ambush strike!",
      specialType: "teleport",
      costumes: [
        { id: "default", name: "Midnight Shinobi", body: "#4c1d95", accent: "#c084fc", cost: 0 },
        { id: "crimson", name: "Crimson Scarf", body: "#881337", accent: "#fda4af", cost: 65 },
        { id: "moon", name: "Silver Mist", body: "#334155", accent: "#e2e8f0", cost: 120 }
      ],
      swords: [
        { id: "default", name: "Dark Energy Katana", color: "#7c3aed", glow: "#ddd6fe", cost: 0 },
        { id: "phantom", name: "Phantom Fang", color: "#db2777", glow: "#f9a8d4", cost: 75 },
        { id: "eclipse", name: "Eclipse Edge", color: "#0f172a", glow: "#a78bfa", cost: 130 }
      ]
    },
    {
      id: "flora", name: "Flora", title: "Nature Blossom Knight",
      trait: "flower", swordStyle: "leaf",
      bodyColor: "#22c55e", hairColor: "#86efac", accentColor: "#dcfce7", swordColor: "#16a34a",
      atk: 7, def: 8, spd: 8, maxHp: 125,
      specialName: "Petal Storm Burst",
      specialDesc: "Summons a blooming flower wave that damages foes & heals HP!",
      specialType: "bloom",
      costumes: [
        { id: "default", name: "Emerald Bloom", body: "#22c55e", accent: "#dcfce7", cost: 0 },
        { id: "cherry", name: "Spring Blossom", body: "#f472b6", accent: "#fce7f3", cost: 60 },
        { id: "autumn", name: "Maple Guardian", body: "#ea580c", accent: "#ffedd5", cost: 110 }
      ],
      swords: [
        { id: "default", name: "Flower Petal Sword", color: "#16a34a", glow: "#bbf7d0", cost: 0 },
        { id: "rose", name: "Thorn Rose Rapier", color: "#e11d48", glow: "#fecdd3", cost: 70 },
        { id: "lotus", name: "Golden Lotus Blade", color: "#84cc16", glow: "#fef08a", cost: 120 }
      ]
    },
    {
      id: "blaze", name: "Blaze", title: "Fiery Spark Warrior",
      trait: "flame", swordStyle: "flame",
      bodyColor: "#f97316", hairColor: "#dc2626", accentColor: "#fef08a", swordColor: "#ef4444",
      atk: 10, def: 6, spd: 8, maxHp: 118,
      specialName: "Fire Sword Explosion",
      specialDesc: "Slams down a blazing inferno shockwave around Blaze!",
      specialType: "explosion",
      costumes: [
        { id: "default", name: "Magma Striker", body: "#f97316", accent: "#fef08a", cost: 0 },
        { id: "bluefire", name: "Blue Comet", body: "#0284c7", accent: "#bae6fd", cost: 70 },
        { id: "phoenix", name: "Phoenix Gold", body: "#dc2626", accent: "#fde047", cost: 125 }
      ],
      swords: [
        { id: "default", name: "Flaming Greatblade", color: "#ef4444", glow: "#fde047", cost: 0 },
        { id: "solar", name: "Solar Flare Edge", color: "#f59e0b", glow: "#ffffff", cost: 75 },
        { id: "blueflame", name: "Azure Flame Blade", color: "#06b6d4", glow: "#cffafe", cost: 130 }
      ]
    },
    {
      id: "frosty", name: "Frosty", title: "Snow Crystal Knight",
      trait: "crystal", swordStyle: "crystal",
      bodyColor: "#67e8f9", hairColor: "#e0f2fe", accentColor: "#ffffff", swordColor: "#06b6d4",
      atk: 8, def: 9, spd: 7, maxHp: 130,
      specialName: "Glacier Ice Projectile",
      specialDesc: "Fires piercing ice crystals that chill & slow the foe!",
      specialType: "ice_proj",
      costumes: [
        { id: "default", name: "Glacier Coat", body: "#67e8f9", accent: "#ffffff", cost: 0 },
        { id: "aurora", name: "Aurora Borealis", body: "#2dd4bf", accent: "#e9d5ff", cost: 65 },
        { id: "royal", name: "Winter Monarch", body: "#3b82f6", accent: "#f0f9ff", cost: 115 }
      ],
      swords: [
        { id: "default", name: "Frozen Crystal Blade", color: "#06b6d4", glow: "#ecfeff", cost: 0 },
        { id: "diamond", name: "Diamond Icicle", color: "#38bdf8", glow: "#ffffff", cost: 70 },
        { id: "glacier", name: "Frostbite Claymore", color: "#818cf8", glow: "#cffafe", cost: 125 }
      ]
    },
    {
      id: "spark", name: "Spark", title: "Volt Striker",
      trait: "bolt", swordStyle: "bolt",
      bodyColor: "#facc15", hairColor: "#fef08a", accentColor: "#1e293b", swordColor: "#eab308",
      atk: 8, def: 6, spd: 10, maxHp: 115,
      specialName: "Thunderbolt Dash",
      specialDesc: "Zips across the stage in a lightning bolt strike!",
      specialType: "dash",
      costumes: [
        { id: "default", name: "Volt Yellow", body: "#facc15", accent: "#1e293b", cost: 0 },
        { id: "neon", name: "Neon Plasma", body: "#a3e635", accent: "#0f172a", cost: 65 },
        { id: "storm", name: "Storm Violet", body: "#8b5cf6", accent: "#fde047", cost: 120 }
      ],
      swords: [
        { id: "default", name: "Electric Volt Blade", color: "#eab308", glow: "#fef9c3", cost: 0 },
        { id: "plasma", name: "Plasma Arc Saber", color: "#38bdf8", glow: "#fde047", cost: 75 },
        { id: "thunder", name: "Thor's Spark", color: "#f97316", glow: "#fef08a", cost: 125 }
      ]
    },
    {
      id: "bunny", name: "Bunny", title: "Moonlight Hopper",
      trait: "bunny", swordStyle: "crescent",
      bodyColor: "#f472b6", hairColor: "#ffffff", accentColor: "#fde68a", swordColor: "#ec4899",
      atk: 8, def: 7, spd: 9, maxHp: 116,
      specialName: "Fast Moonlight Slash",
      specialDesc: "Unleashes rapid lunar crescent slashes & leaps high!",
      specialType: "moon_dash",
      costumes: [
        { id: "default", name: "Lunar Pink", body: "#f472b6", accent: "#fde68a", cost: 0 },
        { id: "snow", name: "Snow Rabbit", body: "#e2e8f0", accent: "#fb7185", cost: 60 },
        { id: "midnight", name: "Star Bunny", body: "#6366f1", accent: "#fef08a", cost: 115 }
      ],
      swords: [
        { id: "default", name: "Moon-Shaped Blade", color: "#ec4899", glow: "#fef08a", cost: 0 },
        { id: "silver", name: "Silver Crescent", color: "#cbd5e1", glow: "#fde68a", cost: 70 },
        { id: "eclipse_m", name: "Blood Moon Edge", color: "#e11d48", glow: "#fda4af", cost: 125 }
      ]
    },
    {
      id: "draco", name: "Draco", title: "Little Dragon Knight",
      trait: "dragon", swordStyle: "dragon",
      bodyColor: "#ef4444", hairColor: "#fbbf24", accentColor: "#fde047", swordColor: "#dc2626",
      atk: 10, def: 8, spd: 8, maxHp: 128,
      specialName: "Dragon Fire Wave",
      specialDesc: "Soars & breathes a roaring golden-red dragon fire wave!",
      specialType: "dragon_wave",
      costumes: [
        { id: "default", name: "Ruby Wyrmling", body: "#ef4444", accent: "#fde047", cost: 0 },
        { id: "emerald", name: "Jade Dragon", body: "#10b981", accent: "#fde047", cost: 75 },
        { id: "cosmic", name: "Astral Dragon", body: "#7c3aed", accent: "#38bdf8", cost: 135 }
      ],
      swords: [
        { id: "default", name: "Magical Dragon Sword", color: "#dc2626", glow: "#fbbf24", cost: 0 },
        { id: "fang", name: "Wyvern Fang", color: "#10b981", glow: "#a7f3d0", cost: 80 },
        { id: "imperial", name: "Imperial Dragonblade", color: "#f59e0b", glow: "#fef08a", cost: 140 }
      ]
    }
  ];

  const ARENAS = [
    { id: "forest", name: "Magical Forest", cost: 0, sky: ["#1a4332", "#40916c", "#95d5b2"], floor: "#2d6a4f", accent: "#d8f3dc", particle: "firefly" },
    { id: "castle", name: "Castle Courtyard", cost: 0, sky: ["#1e3a8a", "#3b82f6", "#bfdbfe"], floor: "#64748b", accent: "#fbbf24", particle: "leaf" },
    { id: "candy", name: "Candy Kingdom", cost: 0, sky: ["#db2777", "#f472b6", "#fce7f3"], floor: "#f9a8d4", accent: "#fef08a", particle: "sparkle" },
    { id: "snow", name: "Snowy Mountain", cost: 0, sky: ["#0f172a", "#1e40af", "#bae6fd"], floor: "#e0f2fe", accent: "#ffffff", particle: "snow" },
    { id: "volcano", name: "Fire Volcano", cost: 80, sky: ["#450a0a", "#991b1b", "#f97316"], floor: "#292524", accent: "#fbbf24", particle: "ember" },
    { id: "cloud", name: "Cloud Kingdom", cost: 100, sky: ["#0284c7", "#38bdf8", "#f0f9ff"], floor: "#f8fafc", accent: "#fde047", particle: "sparkle" },
    { id: "temple", name: "Ancient Temple", cost: 120, sky: ["#3f2e18", "#785a28", "#d6b370"], floor: "#57534e", accent: "#22d3ee", particle: "firefly" },
    { id: "moonlight", name: "Moonlight Battlefield", cost: 150, sky: ["#09051a", "#31105f", "#6d28d9"], floor: "#1e1b4b", accent: "#fde68a", particle: "star" }
  ];

  function getWarrior(id) {
    return WARRIORS.find((w) => w.id === id) || WARRIORS[0];
  }

  function getArena(id) {
    return ARENAS.find((a) => a.id === id) || ARENAS[0];
  }

  NS.Data = { WARRIORS, ARENAS, getWarrior, getArena };
})(window);
