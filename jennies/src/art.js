(function (global) {
  "use strict";
  const NS = (global.XmasChef = global.XmasChef || {});

  function getChefSVG(mood) {
    const smile =
      mood === "cheer"
        ? '<path d="M48 64 Q60 76 72 64" fill="#c62828" stroke="#5d2e18" stroke-width="2.5" stroke-linecap="round"/>'
        : mood === "focus"
        ? '<path d="M52 65 Q60 69 68 65" fill="none" stroke="#5d2e18" stroke-width="2.5" stroke-linecap="round"/>'
        : '<path d="M49 63 Q60 73 71 63" fill="none" stroke="#5d2e18" stroke-width="2.8" stroke-linecap="round"/>';
    const eyes =
      mood === "cheer"
        ? '<path d="M44 52 Q48 47 52 52" fill="none" stroke="#2c1d12" stroke-width="2.8" stroke-linecap="round"/><path d="M68 52 Q72 47 76 52" fill="none" stroke="#2c1d12" stroke-width="2.8" stroke-linecap="round"/>'
        : '<circle cx="48" cy="52" r="3.4" fill="#2c1d12"/><circle cx="72" cy="52" r="3.4" fill="#2c1d12"/><circle cx="49.2" cy="50.8" r="1.1" fill="#fff"/><circle cx="73.2" cy="50.8" r="1.1" fill="#fff"/>';

    return `
      <svg viewBox="0 0 120 130" width="100%" height="100%">
        <!-- Body / Chef Coat -->
        <path d="M26 122 C26 92 42 84 60 84 C78 84 94 92 94 122 Z" fill="#ffffff" stroke="#d9c6a5" stroke-width="2.5"/>
        <path d="M46 86 L60 104 L74 86" fill="#c62828"/>
        <circle cx="60" cy="108" r="2.5" fill="#1b5e20"/>
        <circle cx="60" cy="117" r="2.5" fill="#1b5e20"/>
        <!-- Face -->
        <circle cx="60" cy="56" r="24" fill="#ffd7ba" stroke="#e2af89" stroke-width="2"/>
        <!-- Rosy Cheeks -->
        <ellipse cx="42" cy="60" rx="4.5" ry="2.8" fill="#ff8a80" opacity="0.55"/>
        <ellipse cx="78" cy="60" rx="4.5" ry="2.8" fill="#ff8a80" opacity="0.55"/>
        ${eyes}
        ${smile}
        <!-- Festive Chef + Santa Hat -->
        <path d="M35 39 C30 22 44 12 60 14 C78 12 92 22 85 39 Z" fill="#c62828" stroke="#8e1616" stroke-width="2"/>
        <path d="M78 16 C92 14 100 26 96 36" fill="none" stroke="#c62828" stroke-width="8" stroke-linecap="round"/>
        <circle cx="97" cy="37" r="7" fill="#ffffff" stroke="#e5d7be" stroke-width="1.5"/>
        <rect x="31" y="34" width="58" height="11" rx="5.5" fill="#ffffff" stroke="#e5d7be" stroke-width="2"/>
        <!-- Holly Leaf on Hat -->
        <ellipse cx="42" cy="36" rx="5" ry="2.8" transform="rotate(-25 42 36)" fill="#2e7d32"/>
        <ellipse cx="48" cy="35" rx="5" ry="2.8" transform="rotate(20 48 35)" fill="#1b5e20"/>
        <circle cx="45" cy="37" r="2.3" fill="#d32f2f"/>
      </svg>`;
  }

  function getTreeSVG() {
    return `
      <svg viewBox="0 0 100 130" width="100%" height="100%">
        <rect x="43" y="104" width="14" height="20" rx="2" fill="#6d4320"/>
        <polygon points="50,10 18,52 82,52" fill="#2e7d32"/>
        <polygon points="50,34 13,80 87,80" fill="#256d29"/>
        <polygon points="50,58 8,108 92,108" fill="#1b5e20"/>
        <polygon points="50,2 53,10 61,10 55,15 57,23 50,18 43,23 45,15 39,10 47,10" fill="#ffd54f"/>
        <circle cx="40" cy="44" r="4" fill="#ff5252"/>
        <circle cx="62" cy="48" r="4" fill="#ffd740"/>
        <circle cx="32" cy="72" r="4.5" fill="#80d8ff"/>
        <circle cx="56" cy="70" r="4" fill="#ff5252"/>
        <circle cx="70" cy="94" r="4.5" fill="#ffd740"/>
        <circle cx="30" cy="96" r="4.5" fill="#ff8a80"/>
        <circle cx="50" cy="90" r="4" fill="#ffffff"/>
      </svg>`;
  }

  // Color & shape metadata for every ingredient ID used across the 100 recipes
  const INGREDIENT_STYLES = {
    flour: { kind: "jar", color: "#fff8e7", accent: "#c62828", label: "FLOUR", dropColor: "#fff8e7" },
    sugar: { kind: "jar", color: "#ffffff", accent: "#2e7d32", label: "SUGAR", dropColor: "#ffffff" },
    brown_sugar: { kind: "jar", color: "#b67844", accent: "#6d4320", label: "BROWN", dropColor: "#b67844" },
    powdered_sugar: { kind: "jar", color: "#fdfdfd", accent: "#90caf9", label: "ICING", dropColor: "#ffffff" },
    butter: { kind: "butter", color: "#ffe066", accent: "#f4b400", dropColor: "#ffe066" },
    ghee: { kind: "jar", color: "#ffd54f", accent: "#d97706", label: "GHEE", dropColor: "#ffd54f" },
    egg: { kind: "egg", color: "#f6dfbf", accent: "#ffb300", dropColor: "#ffb300" },
    milk: { kind: "bottle", color: "#f8fbff", accent: "#1976d2", label: "MILK", dropColor: "#ffffff" },
    cream: { kind: "bottle", color: "#fff6e5", accent: "#c62828", label: "CREAM", dropColor: "#fff6e5" },
    coconut_milk: { kind: "bottle", color: "#f4fff8", accent: "#2e7d32", label: "COCO", dropColor: "#ffffff" },
    yogurt: { kind: "jar", color: "#fbfbfb", accent: "#26a69a", label: "CURD", dropColor: "#ffffff" },
    vanilla: { kind: "dropper", color: "#5c3317", accent: "#f4b400", label: "VAN", dropColor: "#5c3317" },
    baking_powder: { kind: "tin", color: "#e53935", accent: "#ffd54f", label: "B.PWD", dropColor: "#fffdf5" },
    yeast: { kind: "packet", color: "#ffe0b2", accent: "#bf360c", label: "YEAST", dropColor: "#e6c280" },
    cocoa: { kind: "tin", color: "#5d3a24", accent: "#ffd54f", label: "COCOA", dropColor: "#5d3a24" },
    chocolate: { kind: "bar", color: "#4e2a17", accent: "#8d5524", dropColor: "#4e2a17" },
    white_chocolate: { kind: "bar", color: "#fff3d6", accent: "#e6c78f", dropColor: "#fff3d6" },
    honey: { kind: "jar", color: "#f59e0b", accent: "#92400e", label: "HONEY", dropColor: "#f59e0b" },
    maple_syrup: { kind: "bottle", color: "#b45309", accent: "#fbbf24", label: "MAPLE", dropColor: "#b45309" },
    caramel: { kind: "jar", color: "#c26d1f", accent: "#78350f", label: "CARML", dropColor: "#c26d1f" },
    oil: { kind: "bottle", color: "#fde047", accent: "#ca8a04", label: "OIL", dropColor: "#fde047" },
    cinnamon: { kind: "spice", color: "#a15426", accent: "#5c2b0e", label: "CINN", dropColor: "#a15426" },
    nutmeg: { kind: "spice", color: "#8d5524", accent: "#4a2c12", label: "NUTM", dropColor: "#8d5524" },
    ginger: { kind: "root", color: "#d4a359", accent: "#9c6d2c", dropColor: "#d4a359" },
    cardamom: { kind: "spice", color: "#689f38", accent: "#33691e", label: "CARD", dropColor: "#8bc34a" },
    turmeric: { kind: "spice", color: "#f59e0b", accent: "#b45309", label: "TURM", dropColor: "#f59e0b" },
    paprika: { kind: "spice", color: "#d84315", accent: "#8e1616", label: "PAPRK", dropColor: "#e64a19" },
    chili_powder: { kind: "spice", color: "#c62828", accent: "#7f0000", label: "CHILI", dropColor: "#d32f2f" },
    garam_masala: { kind: "spice", color: "#795548", accent: "#3e2723", label: "MASALA", dropColor: "#795548" },
    pepper: { kind: "spice", color: "#424242", accent: "#111111", label: "PEPP", dropColor: "#424242" },
    salt: { kind: "spice", color: "#eceff1", accent: "#607d8b", label: "SALT", dropColor: "#ffffff" },
    saffron: { kind: "spice", color: "#ff6f00", accent: "#ffd54f", label: "SAFF", dropColor: "#ff8f00" },
    peppermint: { kind: "candy", color: "#ef5350", accent: "#ffffff", dropColor: "#ef5350" },
    coffee: { kind: "bottle", color: "#3e2723", accent: "#d7ccc8", label: "BREW", dropColor: "#3e2723" },
    apple: { kind: "fruit", color: "#e53935", accent: "#43a047", dropColor: "#fff3d6" },
    cherry: { kind: "cherry", color: "#c62828", accent: "#2e7d32", dropColor: "#c62828" },
    cranberry: { kind: "berries", color: "#b71c1c", accent: "#e57373", dropColor: "#b71c1c" },
    strawberry: { kind: "fruit", color: "#e53935", accent: "#43a047", dropColor: "#ef5350" },
    orange: { kind: "fruit", color: "#fb8c00", accent: "#2e7d32", dropColor: "#ffa726" },
    lemon: { kind: "fruit", color: "#fdd835", accent: "#9e9d24", dropColor: "#fff176" },
    pomegranate: { kind: "fruit", color: "#ad1457", accent: "#f48fb1", dropColor: "#c2185b" },
    raisins: { kind: "berries", color: "#5d2a42", accent: "#8e4a65", dropColor: "#5d2a42" },
    dried_fruit: { kind: "berries", color: "#c62828", accent: "#f4b400", dropColor: "#d84315" },
    nuts: { kind: "nuts", color: "#c69258", accent: "#7b4f24", dropColor: "#c69258" },
    jam: { kind: "jar", color: "#d81b60", accent: "#880e4f", label: "JAM", dropColor: "#e91e63" },
    pumpkin: { kind: "fruit", color: "#ef6c00", accent: "#2e7d32", dropColor: "#fb8c00" },
    carrot: { kind: "carrot", color: "#fb8c00", accent: "#2e7d32", dropColor: "#fb8c00" },
    potato: { kind: "potato", color: "#cfa670", accent: "#8c6239", dropColor: "#f3dfb6" },
    onion: { kind: "onion", color: "#ab47bc", accent: "#e1bee7", dropColor: "#e1bee7" },
    garlic: { kind: "garlic", color: "#f5efe6", accent: "#cbbba0", dropColor: "#fffdf8" },
    tomato: { kind: "fruit", color: "#e53935", accent: "#2e7d32", dropColor: "#ef5350" },
    mushroom: { kind: "mushroom", color: "#d7ccc8", accent: "#8d6e63", dropColor: "#bcaaa4" },
    herbs: { kind: "herb", color: "#2e7d32", accent: "#66bb6a", dropColor: "#43a047" },
    curry_leaves: { kind: "herb", color: "#1b5e20", accent: "#4caf50", dropColor: "#2e7d32" },
    chicken: { kind: "meat", color: "#f2b8a2", accent: "#d97b66", dropColor: "#f2b8a2" },
    turkey: { kind: "meat", color: "#eab095", accent: "#c96a4b", dropColor: "#eab095" },
    duck: { kind: "meat", color: "#d98c7a", accent: "#a84c3a", dropColor: "#d98c7a" },
    beef: { kind: "steak", color: "#b71c1c", accent: "#ffcdd2", dropColor: "#b71c1c" },
    lamb: { kind: "steak", color: "#c62828", accent: "#ef9a9a", dropColor: "#c62828" },
    pork: { kind: "steak", color: "#ef9a9a", accent: "#e57373", dropColor: "#ef9a9a" },
    fish: { kind: "fish", color: "#90caf9", accent: "#eceff1", dropColor: "#e3f2fd" },
    sausage: { kind: "sausage", color: "#b55239", accent: "#7f3320", dropColor: "#b55239" },
    bacon: { kind: "bacon", color: "#c62828", accent: "#ffebee", dropColor: "#c62828" },
    rice: { kind: "jar", color: "#fffdf9", accent: "#f4b400", label: "RICE", dropColor: "#ffffff" },
    pasta: { kind: "jar", color: "#ffd54f", accent: "#e65100", label: "PASTA", dropColor: "#ffd54f" },
    cheese: { kind: "cheese", color: "#ffd54f", accent: "#f59e0b", dropColor: "#ffe082" },
    cream_cheese: { kind: "jar", color: "#fffdf5", accent: "#1976d2", label: "CHZ", dropColor: "#fffdf5" },
    bread: { kind: "bread", color: "#d79b5b", accent: "#8d5524", dropColor: "#d79b5b" },
    pastry: { kind: "bread", color: "#f3c57a", accent: "#b87a30", dropColor: "#f3c57a" },
    broth: { kind: "bottle", color: "#eab308", accent: "#854d0e", label: "BROTH", dropColor: "#facc15" },
    apple_juice: { kind: "bottle", color: "#f59e0b", accent: "#b45309", label: "CIDER", dropColor: "#fbbf24" },
    cranberry_juice: { kind: "bottle", color: "#b71c1c", accent: "#ef5350", label: "CRAN", dropColor: "#c62828" },
    soda: { kind: "bottle", color: "#e0f7fa", accent: "#0097a7", label: "FIZZ", dropColor: "#e0f7fa" },
    ice: { kind: "ice", color: "#b3e5fc", accent: "#ffffff", dropColor: "#e1f5fe" },
    marshmallows: { kind: "berries", color: "#ffffff", accent: "#f8bbd0", dropColor: "#ffffff" },
    whipped_cream: { kind: "bottle", color: "#ffffff", accent: "#c62828", label: "WHIP", dropColor: "#ffffff" },
    sprinkles: { kind: "spice", color: "#ff4081", accent: "#ffd740", label: "SPRK", dropColor: "#ff4081" },
    frosting: { kind: "jar", color: "#fffdf8", accent: "#c62828", label: "ICING", dropColor: "#fffdf8" },
    gravy: { kind: "jar", color: "#794524", accent: "#4e2a14", label: "GRAVY", dropColor: "#794524" },
    oats: { kind: "jar", color: "#e6cca0", accent: "#8d6e63", label: "OATS", dropColor: "#e6cca0" },
    peas: { kind: "berries", color: "#43a047", accent: "#a5d6a7", dropColor: "#43a047" },
    jaggery: { kind: "butter", color: "#8b4513", accent: "#5c2b0a", dropColor: "#8b4513" }
  };

  function getIngredientColor(id) {
    return (INGREDIENT_STYLES[id] && INGREDIENT_STYLES[id].dropColor) || "#f5deb3";
  }

  function getIngredientSVG(id) {
    const s = INGREDIENT_STYLES[id] || { kind: "jar", color: "#f5deb3", accent: "#c62828", label: id.slice(0, 4).toUpperCase() };
    switch (s.kind) {
      case "jar":
        return `<svg viewBox="0 0 64 64" width="100%" height="100%">
          <rect x="18" y="8" width="28" height="8" rx="3" fill="${s.accent}"/>
          <rect x="14" y="16" width="36" height="40" rx="8" fill="${s.color}" stroke="#8d6e63" stroke-width="2.5"/>
          <rect x="17" y="27" width="30" height="16" rx="3" fill="#fffdf8" stroke="${s.accent}" stroke-width="1.5"/>
          <text x="32" y="38" text-anchor="middle" font-size="7.5" font-weight="900" fill="${s.accent}">${s.label || ""}</text>
        </svg>`;
      case "bottle":
        return `<svg viewBox="0 0 64 64" width="100%" height="100%">
          <rect x="26" y="6" width="12" height="7" rx="2" fill="${s.accent}"/>
          <path d="M26 13 L38 13 L44 26 L44 54 C44 56 42 58 39 58 L25 58 C22 58 20 56 20 54 L20 26 Z" fill="${s.color}" stroke="#78909c" stroke-width="2.5"/>
          <rect x="21" y="32" width="22" height="14" rx="2" fill="${s.accent}"/>
          <text x="32" y="42" text-anchor="middle" font-size="7" font-weight="900" fill="#fff">${s.label || ""}</text>
        </svg>`;
      case "egg":
        return `<svg viewBox="0 0 64 64" width="100%" height="100%">
          <ellipse cx="32" cy="34" rx="16" ry="21" fill="${s.color}" stroke="#c5a47e" stroke-width="2.5"/>
          <ellipse cx="26" cy="26" rx="4" ry="7" fill="#ffffff" opacity="0.65" transform="rotate(-18 26 26)"/>
        </svg>`;
      case "butter":
        return `<svg viewBox="0 0 64 64" width="100%" height="100%">
          <polygon points="10,36 46,36 54,24 18,24" fill="${s.color}" stroke="${s.accent}" stroke-width="2"/>
          <rect x="10" y="36" width="36" height="14" rx="2" fill="${s.accent}" opacity="0.88" stroke="#9e6d00" stroke-width="1.5"/>
          <polygon points="46,36 54,24 54,38 46,50" fill="${s.color}" stroke="#9e6d00" stroke-width="1.5"/>
        </svg>`;
      case "dropper":
        return `<svg viewBox="0 0 64 64" width="100%" height="100%">
          <rect x="27" y="8" width="10" height="10" rx="3" fill="#212121"/>
          <rect x="20" y="18" width="24" height="38" rx="6" fill="${s.color}" stroke="#3e2723" stroke-width="2"/>
          <rect x="22" y="28" width="20" height="15" fill="${s.accent}" rx="2"/>
          <text x="32" y="38" text-anchor="middle" font-size="7" font-weight="900" fill="#3e2723">${s.label}</text>
        </svg>`;
      case "tin":
      case "spice":
        return `<svg viewBox="0 0 64 64" width="100%" height="100%">
          <rect x="17" y="12" width="30" height="7" rx="3" fill="${s.accent}"/>
          <rect x="19" y="19" width="26" height="36" rx="5" fill="${s.color}" stroke="#4e342e" stroke-width="2"/>
          <rect x="21" y="29" width="22" height="14" rx="2" fill="#fffdf8"/>
          <text x="32" y="39" text-anchor="middle" font-size="6.8" font-weight="900" fill="#3e2723">${s.label || ""}</text>
        </svg>`;
      case "packet":
        return `<svg viewBox="0 0 64 64" width="100%" height="100%">
          <rect x="16" y="12" width="32" height="42" rx="4" fill="${s.color}" stroke="${s.accent}" stroke-width="2.5"/>
          <text x="32" y="36" text-anchor="middle" font-size="8" font-weight="900" fill="${s.accent}">${s.label}</text>
        </svg>`;
      case "bar":
        return `<svg viewBox="0 0 64 64" width="100%" height="100%">
          <rect x="12" y="16" width="40" height="32" rx="4" fill="${s.color}" stroke="${s.accent}" stroke-width="2"/>
          <line x1="25" y1="16" x2="25" y2="48" stroke="${s.accent}" stroke-width="2"/>
          <line x1="39" y1="16" x2="39" y2="48" stroke="${s.accent}" stroke-width="2"/>
          <line x1="12" y1="32" x2="52" y2="32" stroke="${s.accent}" stroke-width="2"/>
        </svg>`;
      case "fruit":
        return `<svg viewBox="0 0 64 64" width="100%" height="100%">
          <circle cx="32" cy="36" r="18" fill="${s.color}" stroke="#5d2e18" stroke-width="2"/>
          <path d="M32 18 Q36 9 43 12" fill="none" stroke="#5d4037" stroke-width="3" stroke-linecap="round"/>
          <ellipse cx="39" cy="15" rx="6" ry="3.5" fill="${s.accent}" transform="rotate(-25 39 15)"/>
          <circle cx="25" cy="29" r="3.5" fill="#fff" opacity="0.45"/>
        </svg>`;
      case "cherry":
        return `<svg viewBox="0 0 64 64" width="100%" height="100%">
          <path d="M24 38 Q30 14 40 12 M42 42 Q38 18 40 12" fill="none" stroke="#33691e" stroke-width="2.5"/>
          <circle cx="22" cy="43" r="10" fill="${s.color}"/>
          <circle cx="42" cy="46" r="10" fill="#b71c1c"/>
          <circle cx="19" cy="39" r="2.5" fill="#fff" opacity="0.5"/>
        </svg>`;
      case "berries":
        return `<svg viewBox="0 0 64 64" width="100%" height="100%">
          <circle cx="24" cy="38" r="9" fill="${s.color}" stroke="#3e2723" stroke-width="1.5"/>
          <circle cx="40" cy="38" r="9" fill="${s.color}" stroke="#3e2723" stroke-width="1.5"/>
          <circle cx="32" cy="25" r="9" fill="${s.accent}" stroke="#3e2723" stroke-width="1.5"/>
        </svg>`;
      case "nuts":
        return `<svg viewBox="0 0 64 64" width="100%" height="100%">
          <ellipse cx="24" cy="36" rx="9" ry="12" transform="rotate(-20 24 36)" fill="${s.color}" stroke="${s.accent}" stroke-width="2"/>
          <ellipse cx="40" cy="34" rx="9" ry="12" transform="rotate(24 40 34)" fill="#b87c42" stroke="${s.accent}" stroke-width="2"/>
        </svg>`;
      case "carrot":
        return `<svg viewBox="0 0 64 64" width="100%" height="100%">
          <path d="M22 18 L48 48 L42 52 L16 24 Z" fill="${s.color}" stroke="#bf360c" stroke-width="2"/>
          <path d="M18 18 L12 10 M20 16 L20 8 M23 18 L28 11" stroke="${s.accent}" stroke-width="3" stroke-linecap="round"/>
        </svg>`;
      case "potato":
        return `<svg viewBox="0 0 64 64" width="100%" height="100%">
          <ellipse cx="32" cy="34" rx="20" ry="14" transform="rotate(-12 32 34)" fill="${s.color}" stroke="${s.accent}" stroke-width="2.5"/>
          <circle cx="24" cy="32" r="1.8" fill="${s.accent}"/>
          <circle cx="39" cy="36" r="1.8" fill="${s.accent}"/>
        </svg>`;
      case "onion":
        return `<svg viewBox="0 0 64 64" width="100%" height="100%">
          <path d="M32 10 C35 18 48 24 48 38 C48 48 40 54 32 54 C24 54 16 48 16 38 C16 24 29 18 32 10 Z" fill="${s.color}" stroke="#6a1b9a" stroke-width="2"/>
        </svg>`;
      case "garlic":
        return `<svg viewBox="0 0 64 64" width="100%" height="100%">
          <path d="M32 12 C35 20 46 26 46 39 C46 48 39 52 32 52 C25 52 18 48 18 39 C18 26 29 20 32 12 Z" fill="${s.color}" stroke="${s.accent}" stroke-width="2"/>
          <path d="M32 14 L32 52 M24 28 Q26 42 29 52 M40 28 Q38 42 35 52" fill="none" stroke="${s.accent}" stroke-width="1.5"/>
        </svg>`;
      case "mushroom":
        return `<svg viewBox="0 0 64 64" width="100%" height="100%">
          <rect x="26" y="34" width="12" height="18" rx="4" fill="#efebe9" stroke="#8d6e63" stroke-width="2"/>
          <path d="M12 36 C12 18 52 18 52 36 Z" fill="${s.color}" stroke="${s.accent}" stroke-width="2.5"/>
        </svg>`;
      case "herb":
        return `<svg viewBox="0 0 64 64" width="100%" height="100%">
          <path d="M18 50 Q32 32 46 14" stroke="#1b5e20" stroke-width="3" fill="none"/>
          <ellipse cx="26" cy="36" rx="8" ry="4" transform="rotate(-35 26 36)" fill="${s.color}"/>
          <ellipse cx="38" cy="28" rx="8" ry="4" transform="rotate(20 38 28)" fill="${s.accent}"/>
          <ellipse cx="44" cy="18" rx="7" ry="4" transform="rotate(-20 44 18)" fill="${s.color}"/>
        </svg>`;
      case "meat":
        return `<svg viewBox="0 0 64 64" width="100%" height="100%">
          <ellipse cx="30" cy="32" rx="18" ry="13" fill="${s.color}" stroke="#a15c48" stroke-width="2"/>
          <rect x="44" y="28" width="12" height="7" rx="3" fill="#fff8e7" stroke="#d7ccc8" stroke-width="1.5"/>
          <circle cx="55" cy="29" r="3" fill="#fff8e7"/>
          <circle cx="55" cy="34" r="3" fill="#fff8e7"/>
        </svg>`;
      case "steak":
        return `<svg viewBox="0 0 64 64" width="100%" height="100%">
          <path d="M14 28 C14 16 50 18 50 32 C50 46 38 50 24 46 C14 44 14 36 14 28 Z" fill="${s.color}" stroke="#5d1010" stroke-width="2"/>
          <path d="M22 28 Q32 24 42 30" fill="none" stroke="${s.accent}" stroke-width="2.5" stroke-linecap="round"/>
        </svg>`;
      case "fish":
        return `<svg viewBox="0 0 64 64" width="100%" height="100%">
          <path d="M12 32 Q28 16 46 32 Q28 48 12 32 Z" fill="${s.color}" stroke="#1976d2" stroke-width="2"/>
          <polygon points="45,32 56,22 56,42" fill="${s.color}" stroke="#1976d2" stroke-width="2"/>
          <circle cx="20" cy="30" r="2.2" fill="#1e293b"/>
        </svg>`;
      case "sausage":
      case "bacon":
        return `<svg viewBox="0 0 64 64" width="100%" height="100%">
          <rect x="12" y="22" width="40" height="10" rx="5" fill="${s.color}" stroke="${s.accent}" stroke-width="2"/>
          <rect x="14" y="35" width="38" height="10" rx="5" fill="${s.color}" stroke="${s.accent}" stroke-width="2"/>
        </svg>`;
      case "cheese":
        return `<svg viewBox="0 0 64 64" width="100%" height="100%">
          <polygon points="10,42 52,42 46,18" fill="${s.color}" stroke="${s.accent}" stroke-width="2.5"/>
          <circle cx="32" cy="35" r="3" fill="${s.accent}"/>
          <circle cx="42" cy="37" r="2.5" fill="${s.accent}"/>
        </svg>`;
      case "bread":
        return `<svg viewBox="0 0 64 64" width="100%" height="100%">
          <path d="M12 34 C12 20 52 20 52 34 L50 48 L14 48 Z" fill="${s.color}" stroke="${s.accent}" stroke-width="2.5"/>
          <line x1="24" y1="26" x2="28" y2="34" stroke="${s.accent}" stroke-width="2"/>
          <line x1="36" y1="26" x2="40" y2="34" stroke="${s.accent}" stroke-width="2"/>
        </svg>`;
      case "candy":
        return `<svg viewBox="0 0 64 64" width="100%" height="100%">
          <path d="M24 52 L24 26 C24 14 42 14 42 26" fill="none" stroke="#ffffff" stroke-width="10" stroke-linecap="round"/>
          <path d="M24 52 L24 26 C24 14 42 14 42 26" fill="none" stroke="#e53935" stroke-width="10" stroke-dasharray="6 6" stroke-linecap="round"/>
        </svg>`;
      case "ice":
        return `<svg viewBox="0 0 64 64" width="100%" height="100%">
          <rect x="14" y="22" width="20" height="20" rx="4" fill="${s.color}" stroke="#4fc3f7" stroke-width="2"/>
          <rect x="30" y="16" width="20" height="20" rx="4" fill="#e1f5fe" stroke="#4fc3f7" stroke-width="2" opacity="0.9"/>
        </svg>`;
      default:
        return `<svg viewBox="0 0 64 64" width="100%" height="100%">
          <circle cx="32" cy="32" r="20" fill="${s.color}" stroke="#5d4037" stroke-width="2.5"/>
        </svg>`;
    }
  }

  function getToolSVG(toolId) {
    switch (toolId) {
      case "whisk":
        return `<svg viewBox="0 0 64 64" width="100%" height="100%">
          <rect x="29" y="6" width="6" height="22" rx="3" fill="#c62828"/>
          <ellipse cx="32" cy="41" rx="12" ry="15" fill="none" stroke="#78909c" stroke-width="2.5"/>
          <ellipse cx="32" cy="41" rx="6" ry="15" fill="none" stroke="#90a4ae" stroke-width="2"/>
          <line x1="32" y1="26" x2="32" y2="56" stroke="#607d8b" stroke-width="2"/>
        </svg>`;
      case "beater":
        return `<svg viewBox="0 0 64 64" width="100%" height="100%">
          <path d="M18 14 L46 14 L48 28 L16 28 Z" fill="#c62828" stroke="#7f0000" stroke-width="2"/>
          <rect x="24" y="8" width="16" height="6" rx="3" fill="#ffd54f"/>
          <ellipse cx="24" cy="44" rx="6" ry="12" fill="none" stroke="#607d8b" stroke-width="2.2"/>
          <ellipse cx="40" cy="44" rx="6" ry="12" fill="none" stroke="#607d8b" stroke-width="2.2"/>
        </svg>`;
      case "knife":
        return `<svg viewBox="0 0 64 64" width="100%" height="100%">
          <rect x="10" y="28" width="18" height="8" rx="3" fill="#5d4037"/>
          <path d="M28 26 L56 26 L52 40 L28 36 Z" fill="#cfd8dc" stroke="#607d8b" stroke-width="2"/>
        </svg>`;
      case "rolling_pin":
        return `<svg viewBox="0 0 64 64" width="100%" height="100%">
          <rect x="6" y="29" width="10" height="6" rx="2" fill="#c62828"/>
          <rect x="48" y="29" width="10" height="6" rx="2" fill="#c62828"/>
          <rect x="16" y="22" width="32" height="20" rx="5" fill="#d7a86e" stroke="#8d5524" stroke-width="2"/>
        </svg>`;
      case "cookie_cutter":
        return `<svg viewBox="0 0 64 64" width="100%" height="100%">
          <polygon points="32,8 39,23 55,25 43,36 46,52 32,44 18,52 21,36 9,25 25,23" fill="none" stroke="#c62828" stroke-width="4" stroke-linejoin="round"/>
        </svg>`;
      case "spatula":
      case "spoon":
        return `<svg viewBox="0 0 64 64" width="100%" height="100%">
          <rect x="29" y="24" width="6" height="32" rx="3" fill="#8d5524"/>
          <ellipse cx="32" cy="17" rx="10" ry="11" fill="#d7a86e" stroke="#8d5524" stroke-width="2"/>
        </svg>`;
      case "piping_bag":
      case "icing_tool":
        return `<svg viewBox="0 0 64 64" width="100%" height="100%">
          <polygon points="16,12 48,12 34,50 30,50" fill="#ffebee" stroke="#e57373" stroke-width="2"/>
          <polygon points="29,48 35,48 32,57" fill="#b0bec5"/>
        </svg>`;
      case "shaker":
        return `<svg viewBox="0 0 64 64" width="100%" height="100%">
          <polygon points="22,22 42,22 39,54 25,54" fill="#cfd8dc" stroke="#546e7a" stroke-width="2"/>
          <path d="M24 22 L28 12 L36 12 L40 22 Z" fill="#eceff1" stroke="#546e7a" stroke-width="2"/>
        </svg>`;
      case "cake_tin":
        return `<svg viewBox="0 0 64 64" width="100%" height="100%">
          <ellipse cx="32" cy="24" rx="22" ry="8" fill="#cfd8dc" stroke="#607d8b" stroke-width="2"/>
          <path d="M10 24 L13 46 C13 52 51 52 51 46 L54 24" fill="#90a4ae" stroke="#546e7a" stroke-width="2"/>
        </svg>`;
      case "plate":
        return `<svg viewBox="0 0 64 64" width="100%" height="100%">
          <ellipse cx="32" cy="36" rx="26" ry="15" fill="#ffffff" stroke="#f4b400" stroke-width="3"/>
          <ellipse cx="32" cy="36" rx="17" ry="9" fill="#fffdf5" stroke="#e0cfa9" stroke-width="1.5"/>
        </svg>`;
      default:
        return `<svg viewBox="0 0 64 64" width="100%" height="100%">
          <circle cx="32" cy="32" r="18" fill="#ffd54f" stroke="#c62828" stroke-width="3"/>
        </svg>`;
    }
  }

  function getBowlSVG(addedIngredients, mixProgress, state) {
    const prog = Math.max(0, Math.min(1, mixProgress || 0));
    const items = addedIngredients || [];
    const baseColor = (state && state.batterColor) || "#f4d6a0";

    // Draw visible ingredient blobs before full mix, smoothly fading into swirling batter
    const rawOpacity = Math.max(0, 1 - prog * 1.15);
    const batterOpacity = Math.min(1, items.length > 0 ? 0.25 + prog * 0.75 : 0);

    let blobs = "";
    items.forEach((id, i) => {
      const col = getIngredientColor(id);
      const angle = (i * 1.7) % (Math.PI * 2);
      const dist = 16 + (i % 3) * 14;
      const cx = 130 + Math.cos(angle) * dist;
      const cy = 96 + Math.sin(angle) * (dist * 0.45);
      if (id === "egg") {
        blobs += `<ellipse cx="${cx}" cy="${cy}" rx="15" ry="10" fill="#fffdf5" opacity="${rawOpacity}"/>
                  <circle cx="${cx}" cy="${cy - 1}" r="7" fill="#ffb300" opacity="${rawOpacity}"/>`;
      } else {
        blobs += `<circle cx="${cx}" cy="${cy}" r="13" fill="${col}" stroke="rgba(0,0,0,0.08)" opacity="${rawOpacity}"/>`;
      }
    });

    const swirlLines =
      prog > 0.12
        ? `<path d="M85 96 Q130 82 175 96 Q130 112 95 98" fill="none" stroke="rgba(255,255,255,0.45)" stroke-width="4" stroke-linecap="round" opacity="${prog}"/>`
        : "";

    return `
      <svg viewBox="0 0 260 180" width="250" height="175">
        <!-- Bowl Shadow -->
        <ellipse cx="130" cy="162" rx="76" ry="12" fill="rgba(0,0,0,0.14)"/>
        <!-- Bowl Back Rim -->
        <ellipse cx="130" cy="84" rx="98" ry="30" fill="#d9cab3" stroke="#8d6e63" stroke-width="3"/>
        <ellipse cx="130" cy="88" rx="90" ry="25" fill="#f6efe2"/>
        <!-- Mixed Batter Pool -->
        ${items.length > 0 ? `<ellipse cx="130" cy="96" rx="82" ry="22" fill="${baseColor}" opacity="${batterOpacity}"/>` : ""}
        ${blobs}
        ${swirlLines}
        <!-- Bowl Front Body -->
        <path d="M32 86 C32 146 76 160 130 160 C184 160 228 146 228 86 C206 108 170 114 130 114 C90 114 54 108 32 86 Z"
              fill="#c62828" stroke="#8e1616" stroke-width="3"/>
        <!-- Festive Holly Stripes on Bowl -->
        <path d="M52 122 Q130 144 208 122" fill="none" stroke="#ffd54f" stroke-width="4" stroke-linecap="round"/>
      </svg>`;
  }

  function getDishSVG(recipe, options) {
    const opts = options || {};
    const baked = opts.baked !== false;
    const decorated = opts.decorated !== false;
    const c1 = recipe.visual?.primary || "#d28b4c";
    const c2 = recipe.visual?.accent || "#c62828";
    const type = recipe.visual?.shape || "cake";
    const bakeScale = baked ? 1 : 0.88;

    let body = "";
    switch (type) {
      case "layer_cake":
      case "cake":
        body = `
          <rect x="66" y="74" width="108" height="58" rx="10" fill="${c1}" stroke="#6d4320" stroke-width="2.5"/>
          ${decorated ? `<path d="M66 80 Q80 94 94 82 Q108 96 120 82 Q134 95 148 82 Q162 94 174 80 L174 72 Q120 62 66 72 Z" fill="${c2}"/>
          <circle cx="95" cy="68" r="6" fill="#d32f2f"/><circle cx="120" cy="64" r="7" fill="#d32f2f"/><circle cx="145" cy="68" r="6" fill="#d32f2f"/>` : ""}
        `;
        break;
      case "bundt":
      case "yule_log":
        body = `
          <ellipse cx="120" cy="96" rx="62" ry="30" fill="${c1}" stroke="#5d3a1a" stroke-width="2.5"/>
          <ellipse cx="120" cy="92" rx="20" ry="9" fill="#f8ecd5"/>
          ${decorated ? `<path d="M74 86 Q120 72 166 86" fill="none" stroke="${c2}" stroke-width="10" stroke-linecap="round"/>` : ""}
        `;
        break;
      case "cookies":
        body = `
          <circle cx="92" cy="96" r="24" fill="${c1}" stroke="#7b4f24" stroke-width="2"/>
          <circle cx="146" cy="92" r="24" fill="${c1}" stroke="#7b4f24" stroke-width="2"/>
          <circle cx="118" cy="112" r="24" fill="${c1}" stroke="#7b4f24" stroke-width="2"/>
          ${decorated ? `<circle cx="92" cy="96" r="7" fill="${c2}"/><circle cx="146" cy="92" r="7" fill="#2e7d32"/><circle cx="118" cy="112" r="7" fill="#ffd54f"/>` : ""}
        `;
        break;
      case "pudding":
      case "pie":
        body = `
          <path d="M64 114 C64 62 176 62 176 114 Z" fill="${c1}" stroke="#6d4320" stroke-width="2.5"/>
          ${decorated ? `<path d="M84 78 Q102 92 120 76 Q138 92 156 78 Q140 60 120 60 Q100 60 84 78 Z" fill="#fffdf8"/>
          <circle cx="120" cy="58" r="6" fill="#c62828"/>` : ""}
        `;
        break;
      case "cupcake":
        body = `
          <polygon points="88,128 152,128 160,92 80,92" fill="#c62828" stroke="#7f0000" stroke-width="2"/>
          <path d="M76 92 C76 62 164 62 164 92 Z" fill="${c1}"/>
          ${decorated ? `<path d="M86 80 C90 54 150 54 154 80 Z" fill="${c2}"/><circle cx="120" cy="52" r="6" fill="#ffd54f"/>` : ""}
        `;
        break;
      case "donut":
        body = `
          <ellipse cx="120" cy="98" rx="52" ry="30" fill="${c1}" stroke="#8d5524" stroke-width="2.5"/>
          ${decorated ? `<ellipse cx="120" cy="94" rx="46" ry="24" fill="${c2}"/>` : ""}
          <ellipse cx="120" cy="96" rx="16" ry="9" fill="#ffffff"/>
        `;
        break;
      case "pancake":
      case "brownie":
        body = `
          <rect x="68" y="108" width="104" height="16" rx="8" fill="${c1}" stroke="#7b4f24" stroke-width="2"/>
          <rect x="72" y="92" width="96" height="16" rx="8" fill="${c1}" stroke="#7b4f24" stroke-width="2"/>
          <rect x="76" y="76" width="88" height="16" rx="8" fill="${c1}" stroke="#7b4f24" stroke-width="2"/>
          ${decorated ? `<rect x="108" y="68" width="24" height="10" rx="3" fill="#ffe066"/><circle cx="96" cy="74" r="5" fill="${c2}"/>` : ""}
        `;
        break;
      case "roast_poultry":
      case "roast_meat":
        body = `
          <ellipse cx="120" cy="98" rx="56" ry="32" fill="${c1}" stroke="#6d3a1a" stroke-width="2.5"/>
          <ellipse cx="80" cy="110" rx="14" ry="8" fill="${c1}" stroke="#6d3a1a" stroke-width="2"/>
          <ellipse cx="160" cy="110" rx="14" ry="8" fill="${c1}" stroke="#6d3a1a" stroke-width="2"/>
          ${decorated ? `<circle cx="76" cy="122" r="5" fill="#2e7d32"/><circle cx="164" cy="122" r="5" fill="#c62828"/><circle cx="120" cy="82" r="6" fill="#ffd54f"/>` : ""}
        `;
        break;
      case "biryani":
      case "curry_stew":
      case "soup":
      case "gratin":
        body = `
          <ellipse cx="120" cy="100" rx="64" ry="26" fill="#5d4037"/>
          <ellipse cx="120" cy="96" rx="56" ry="21" fill="${c1}"/>
          ${decorated ? `<circle cx="102" cy="94" r="6" fill="${c2}"/><circle cx="136" cy="98" r="6" fill="#2e7d32"/><circle cx="120" cy="88" r="5" fill="#ffd54f"/>` : ""}
        `;
        break;
      case "drink_hot":
      case "drink_cold":
        body = `
          <rect x="86" y="54" width="68" height="78" rx="12" fill="${c1}" stroke="#78909c" stroke-width="3"/>
          ${type === "drink_hot" ? `<path d="M154 70 C172 70 172 106 154 106" fill="none" stroke="#78909c" stroke-width="6"/>` : ""}
          ${decorated ? `<path d="M84 56 Q120 34 156 56 Z" fill="${c2}"/><rect x="132" y="28" width="7" height="36" rx="3" transform="rotate(14 132 28)" fill="#c62828"/>` : ""}
        `;
        break;
      default:
        body = `
          <ellipse cx="120" cy="98" rx="58" ry="28" fill="${c1}" stroke="#6d4320" stroke-width="2.5"/>
          ${decorated ? `<circle cx="100" cy="92" r="7" fill="${c2}"/><circle cx="138" cy="96" r="7" fill="#2e7d32"/>` : ""}
        `;
    }

    return `
      <svg viewBox="0 0 240 160" width="100%" height="100%">
        <g transform="translate(120 96) scale(${bakeScale}) translate(-120 -96)">
          <!-- Festive Serving Platter -->
          <ellipse cx="120" cy="128" rx="92" ry="22" fill="#ffffff" stroke="#f4b400" stroke-width="3.5"/>
          <ellipse cx="120" cy="126" rx="74" ry="15" fill="#fffaf0" stroke="#e6d1ab" stroke-width="1.5"/>
          ${body}
        </g>
      </svg>`;
  }

  NS.Art = {
    getChefSVG,
    getTreeSVG,
    getIngredientSVG,
    getIngredientColor,
    getToolSVG,
    getBowlSVG,
    getDishSVG,
    INGREDIENT_STYLES
  };
})(window);
