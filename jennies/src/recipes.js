(function (global) {
  "use strict";
  const NS = (global.XmasChef = global.XmasChef || {});

  const CHAPTERS = [
    { id: 1, name: "Classic Christmas Cakes", range: [1, 10], icon: "🎂" },
    { id: 2, name: "Festive Cookies & Gingerbread", range: [11, 20], icon: "🍪" },
    { id: 3, name: "Puddings, Pies & Tarts", range: [21, 30], icon: "🥧" },
    { id: 4, name: "Cupcakes, Donuts & Breakfast", range: [31, 40], icon: "🧁" },
    { id: 5, name: "Brownies, Fudge & Chocolates", range: [41, 50], icon: "🍫" },
    { id: 6, name: "Roast Poultry & Holiday Mains", range: [51, 60], icon: "🍗" },
    { id: 7, name: "Kerala Festive Specials", range: [61, 70], icon: "🌴" },
    { id: 8, name: "Cozy Soups, Sides & Bakes", range: [71, 80], icon: "🍲" },
    { id: 9, name: "Global Christmas Classics", range: [81, 90], icon: "🌍" },
    { id: 10, name: "Mocktails, Cocoa & Grand Feast", range: [91, 100], icon: "☕" }
  ];

  // Helper builders so all 100 recipes remain concise, readable, and completely customizable
  const ING = (id, name, action) => ({ id, name, action: action || (id === "egg" ? "crack" : "pour") });
  const TOP = (id, name) => ({ id, name });

  function cakeWorkflow(cfg) {
    const stages = [];
    if (cfg.chop && cfg.chop.length) {
      stages.push({ type: "chop", title: "Chop Fruits & Nuts", hint: "Swipe the knife across each item on the board.", items: cfg.chop });
    }
    stages.push({ type: "add", title: "Measure & Add Batter", hint: "Drag each ingredient into the mixing bowl. Tap eggs to crack!", items: cfg.add });
    stages.push({ type: "mix", title: "Whisk Smooth Batter", hint: "Move the " + (cfg.mixTool === "beater" ? "electric beater" : "whisk") + " in circles inside the bowl.", tool: cfg.mixTool || "whisk", targetColor: cfg.batterColor });
    stages.push({ type: "transfer", title: "Pour Into Cake Tin", hint: "Drag the bowl to pour batter into the cake tin.", target: "cake_tin" });
    stages.push({ type: "bake", title: "Bake in Oven", hint: "Open oven, slide tin inside, close door & bake!", mode: "bake", temp: cfg.temp || "180°C", durationMs: cfg.bakeMs || 3800 });
    stages.push({ type: "decorate", title: "Frost & Decorate", hint: "Spread icing over the cake, then place festive toppings!", icingLabel: cfg.icingLabel || "Vanilla Cream", icingColor: cfg.accent, toppings: cfg.toppings });
    stages.push({ type: "serve", title: "Serve Festive Cake", hint: "Drag the finished cake onto the platter to serve!" });
    return stages;
  }

  function cookieWorkflow(cfg) {
    const stages = [
      { type: "add", title: "Prepare Cookie Dough", hint: "Drag dry & wet ingredients into the mixing bowl.", items: cfg.add },
      { type: "mix", title: "Cream & Mix Dough", hint: "Stir and mix until smooth cookie dough forms.", tool: cfg.mixTool || "beater", targetColor: cfg.batterColor },
      { type: "roll", title: "Roll & Cut Shapes", hint: "Roll the dough flat, then stamp festive cookie shapes!", cutShapes: true },
      { type: "bake", title: "Bake Cookies Golden", hint: "Open oven, place baking tray inside, and bake crisp!", mode: "bake", temp: cfg.temp || "175°C", durationMs: cfg.bakeMs || 3400 },
      { type: "decorate", title: "Pipe Icing & Candy", hint: "Pipe colorful icing and sprinkle festive magic!", icingLabel: cfg.icingLabel || "Royal Icing", icingColor: cfg.accent, toppings: cfg.toppings },
      { type: "serve", title: "Serve Cookie Platter", hint: "Plate your warm cookies to serve!" }
    ];
    if (cfg.chop && cfg.chop.length) {
      stages.unshift({ type: "chop", title: "Chop Cookie Mix-Ins", hint: "Chop chocolate or nuts finely for the dough.", items: cfg.chop });
    }
    return stages;
  }

  function piePuddingWorkflow(cfg) {
    const stages = [];
    if (cfg.chop && cfg.chop.length) {
      stages.push({ type: "chop", title: "Slice & Prep Filling", hint: "Drag the knife back and forth to slice the filling.", items: cfg.chop });
    }
    stages.push({ type: "add", title: "Combine Filling & Spices", hint: "Add ingredients into the mixing bowl.", items: cfg.add });
    if (cfg.cookFilling) {
      stages.push({ type: "cook", title: "Simmer Filling", hint: "Turn on the burner and stir until thick and glossy.", vessel: "pot", needStir: true, items: cfg.cookItems || [] });
    } else {
      stages.push({ type: "mix", title: "Mix Filling Smoothly", hint: "Whisk everything together evenly.", tool: cfg.mixTool || "spoon", targetColor: cfg.batterColor });
    }
    if (cfg.rollCrust) {
      stages.push({ type: "roll", title: "Roll Pastry Crust", hint: "Use the rolling pin to flatten the flaky pie crust!", cutShapes: false });
    }
    stages.push({ type: "transfer", title: cfg.steam ? "Pour Into Pudding Mould" : "Fill Pie Dish", hint: "Transfer into the baking dish.", target: cfg.steam ? "pudding_mould" : "pie_dish" });
    stages.push({ type: "bake", title: cfg.steam ? "Steam Pudding" : "Bake Until Golden", hint: cfg.steam ? "Place mould in steamer oven & steam gently!" : "Bake until crust is golden and bubbling!", mode: cfg.steam ? "steam" : "bake", temp: cfg.temp || "190°C", durationMs: 4000 });
    stages.push({ type: "decorate", title: "Garnish & Glaze", hint: "Add cream, sauce, or festive holly garnish!", icingLabel: cfg.icingLabel || "Warm Glaze", icingColor: cfg.accent, toppings: cfg.toppings });
    stages.push({ type: "serve", title: "Serve Warm", hint: "Present your dessert on the festive platter!" });
    return stages;
  }

  function breakfastDonutWorkflow(cfg) {
    const stages = [];
    if (cfg.chop && cfg.chop.length) {
      stages.push({ type: "chop", title: "Prep Fresh Toppings", hint: "Slice fruits or chocolate on the board.", items: cfg.chop });
    }
    stages.push({ type: "add", title: "Mix Batter / Dough", hint: "Add ingredients to the bowl.", items: cfg.add });
    stages.push({ type: "mix", title: "Whisk Until Fluffy", hint: "Whisk vigorously to build airy texture!", tool: cfg.mixTool || "whisk", targetColor: cfg.batterColor });
    if (cfg.roll) {
      stages.push({ type: "roll", title: "Roll & Shape", hint: "Roll out the dough and shape rounds!", cutShapes: true });
    }
    if (cfg.fry) {
      stages.push({ type: "cook", title: cfg.cookTitle || "Fry Until Golden", hint: "Turn on the stove, fry and flip with the spatula!", vessel: "pan", needStir: true, items: cfg.cookItems || [ING("butter", "Butter", "drop")] });
    } else {
      stages.push({ type: "transfer", title: "Fill Baking Tray", hint: "Pour batter into the tray or tins.", target: "baking_tray" });
      stages.push({ type: "bake", title: "Bake Fluffy", hint: "Bake in the warm oven until risen!", mode: "bake", temp: "180°C", durationMs: 3600 });
    }
    stages.push({ type: "decorate", title: "Glaze & Top", hint: "Spread icing or syrup and add toppings!", icingLabel: cfg.icingLabel || "Sweet Glaze", icingColor: cfg.accent, toppings: cfg.toppings });
    stages.push({ type: "serve", title: "Serve Fresh", hint: "Serve warm on the plate!" });
    return stages;
  }

  function roastMainWorkflow(cfg) {
    return [
      { type: "chop", title: "Chop Aromatics & Herbs", hint: "Chop garlic, herbs, and veggies cleanly.", items: cfg.chop },
      { type: "add", title: "Build Festive Marinade", hint: "Mix butter/oil, spices, and glaze into the marinade bowl.", items: cfg.add },
      { type: "mix", title: "Blend Herb Rub", hint: "Whisk the marinade until aromatic and rich.", tool: "whisk", targetColor: cfg.batterColor || "#b45309" },
      { type: "cook", title: "Sear & Baste on Stove", hint: "Sear the meat in butter & herbs on the hot pan!", vessel: "pan", needStir: true, items: cfg.searItems },
      { type: "bake", title: "Roast in Oven", hint: "Transfer to oven and roast until sizzling golden brown!", mode: "roast", temp: cfg.temp || "200°C", durationMs: 4200 },
      { type: "decorate", title: "Glaze & Garnish", hint: "Brush festive glaze and garnish with herbs & fruit!", icingLabel: cfg.icingLabel || "Roast Jus", icingColor: cfg.accent, toppings: cfg.toppings },
      { type: "serve", title: "Serve Holiday Roast", hint: "Present the centerpiece roast on the platter!" }
    ];
  }

  function savoryPotWorkflow(cfg) {
    const stages = [
      { type: "chop", title: "Chop Fresh Ingredients", hint: "Slice onions, spices, veggies, or protein on the board.", items: cfg.chop },
      { type: "cook", title: cfg.cookTitle || "Cook & Simmer in Pot", hint: "Turn on the stove, add ingredients into the pot, and stir!", vessel: cfg.vessel || "pot", needStir: true, items: cfg.cookItems }
    ];
    if (cfg.bakeAfter) {
      stages.push({ type: "transfer", title: "Layer Into Baking Dish", hint: "Transfer into the casserole/dum pot.", target: "pie_dish" });
      stages.push({ type: "bake", title: cfg.bakeTitle || "Bake / Dum Cook", hint: "Bake or dum-seal in the oven until bubbling!", mode: "bake", temp: "190°C", durationMs: 3800 });
    }
    stages.push({ type: "decorate", title: "Final Garnish", hint: "Swirl cream/ghee and add fresh garnishes!", icingLabel: cfg.icingLabel || "Ghee / Cream", icingColor: cfg.accent, toppings: cfg.toppings });
    stages.push({ type: "serve", title: "Serve Hot", hint: "Plate and serve steaming hot!" });
    return stages;
  }

  function drinkWorkflow(cfg) {
    const stages = [];
    if (cfg.chop && cfg.chop.length) {
      stages.push({ type: "chop", title: "Slice Garnish & Citrus", hint: "Slice fresh fruit or chocolate curls.", items: cfg.chop });
    }
    if (cfg.hot) {
      stages.push({ type: "cook", title: "Simmer & Melt in Pot", hint: "Heat milk/cider gently on the stove and stir!", vessel: "pot", needStir: true, items: cfg.add });
      stages.push({ type: "mix", title: "Whisk Frothy", hint: "Whisk until velvety and steaming!", tool: "whisk", targetColor: cfg.batterColor });
    } else {
      stages.push({ type: "add", title: "Pour & Measure Chilled Base", hint: "Add ice, juices, syrups, and fizz into the shaker/pitcher.", items: cfg.add });
      stages.push({ type: "mix", title: "Shake & Blend Mocktail", hint: "Shake briskly to chill and blend flavors!", tool: "shaker", targetColor: cfg.batterColor });
    }
    stages.push({ type: "decorate", title: "Rim, Cream & Garnish", hint: "Top with whipped cream, foam, or festive garnishes!", icingLabel: cfg.icingLabel || "Foam / Rim", icingColor: cfg.accent, toppings: cfg.toppings });
    stages.push({ type: "serve", title: "Serve Festive Drink", hint: "Serve in a chilled/warm festive glass!" });
    return stages;
  }

  const RECIPES = [
    // ==================== CHAPTER 1: CLASSIC CHRISTMAS CAKES (1-10) ====================
    {
      id: 1, name: "Christmas Fruit Cake", chapter: 1, difficulty: "Easy",
      visual: { shape: "cake", primary: "#8d4925", accent: "#fffdf8", batterColor: "#b87a4b" },
      stages: cakeWorkflow({
        chop: [ING("dried_fruit", "Candied Fruit"), ING("nuts", "Almonds & Walnuts")],
        add: [ING("flour", "Flour"), ING("sugar", "Sugar"), ING("butter", "Butter", "drop"), ING("egg", "Eggs", "crack"), ING("milk", "Milk"), ING("vanilla", "Vanilla Essence"), ING("baking_powder", "Baking Powder")],
        mixTool: "whisk", batterColor: "#d7a46e", icingLabel: "White Sugar Glaze",
        toppings: [TOP("cherry", "Glazed Cherries"), TOP("nuts", "Pecans"), TOP("sprinkles", "Festive Sprinkles")]
      })
    },
    {
      id: 2, name: "Classic Chocolate Cake", chapter: 1, difficulty: "Easy",
      visual: { shape: "layer_cake", primary: "#4e2a17", accent: "#3b1d0e", batterColor: "#5c3317" },
      stages: cakeWorkflow({
        add: [ING("flour", "Flour"), ING("sugar", "Sugar"), ING("cocoa", "Cocoa Powder"), ING("butter", "Butter", "drop"), ING("egg", "Eggs", "crack"), ING("milk", "Milk"), ING("baking_powder", "Baking Powder")],
        mixTool: "beater", batterColor: "#5d3620", icingLabel: "Chocolate Fudge",
        toppings: [TOP("chocolate", "Choco Curls"), TOP("cherry", "Cherries"), TOP("sprinkles", "Gold Stars")]
      })
    },
    {
      id: 3, name: "Vanilla Sponge Cake", chapter: 1, difficulty: "Easy",
      visual: { shape: "cake", primary: "#f3c778", accent: "#ffffff", batterColor: "#f7dfa8" },
      stages: cakeWorkflow({
        add: [ING("flour", "Cake Flour"), ING("sugar", "Caster Sugar"), ING("butter", "Soft Butter", "drop"), ING("egg", "Eggs", "crack"), ING("milk", "Warm Milk"), ING("vanilla", "Vanilla Bean")],
        mixTool: "whisk", batterColor: "#f6e0a6", icingLabel: "Whipped Vanilla",
        toppings: [TOP("strawberry", "Strawberries"), TOP("sprinkles", "Snow Sprinkles")]
      })
    },
    {
      id: 4, name: "Traditional Plum Cake", chapter: 1, difficulty: "Easy",
      visual: { shape: "cake", primary: "#6f3317", accent: "#f4b400", batterColor: "#7c4223" },
      stages: cakeWorkflow({
        chop: [ING("raisins", "Soaked Raisins"), ING("dried_fruit", "Plums & Peel")],
        add: [ING("flour", "Flour"), ING("brown_sugar", "Brown Sugar"), ING("butter", "Butter", "drop"), ING("egg", "Eggs", "crack"), ING("cinnamon", "Cinnamon"), ING("nutmeg", "Nutmeg")],
        mixTool: "whisk", batterColor: "#7e4827", icingLabel: "Caramel Glaze",
        toppings: [TOP("nuts", "Cashews"), TOP("cherry", "Cherries")]
      })
    },
    {
      id: 5, name: "Red Velvet Yule Cake", chapter: 1, difficulty: "Medium",
      visual: { shape: "layer_cake", primary: "#b71c1c", accent: "#fffdf8", batterColor: "#c62828" },
      stages: cakeWorkflow({
        add: [ING("flour", "Flour"), ING("sugar", "Sugar"), ING("cocoa", "Cocoa"), ING("butter", "Butter", "drop"), ING("egg", "Eggs", "crack"), ING("yogurt", "Buttermilk"), ING("vanilla", "Vanilla")],
        mixTool: "beater", batterColor: "#b71c1c", icingLabel: "Cream Cheese Frosting",
        toppings: [TOP("cranberry", "Cranberries"), TOP("white_chocolate", "White Choco")]
      })
    },
    {
      id: 6, name: "Spiced Gingerbread Cake", chapter: 1, difficulty: "Medium",
      visual: { shape: "cake", primary: "#9c5726", accent: "#fff8e7", batterColor: "#a8612b" },
      stages: cakeWorkflow({
        chop: [ING("ginger", "Fresh Ginger")],
        add: [ING("flour", "Flour"), ING("brown_sugar", "Dark Sugar"), ING("honey", "Molasses Honey"), ING("butter", "Butter", "drop"), ING("egg", "Eggs", "crack"), ING("cinnamon", "Cinnamon")],
        mixTool: "whisk", batterColor: "#9c5928", icingLabel: "Lemon Icing",
        toppings: [TOP("orange", "Candied Orange"), TOP("sprinkles", "Ginger Crumbs")]
      })
    },
    {
      id: 7, name: "Marble Bundt Cake", chapter: 1, difficulty: "Medium",
      visual: { shape: "bundt", primary: "#e0aa64", accent: "#4e2a17", batterColor: "#c68a53" },
      stages: cakeWorkflow({
        add: [ING("flour", "Flour"), ING("sugar", "Sugar"), ING("butter", "Butter", "drop"), ING("egg", "Eggs", "crack"), ING("milk", "Milk"), ING("cocoa", "Cocoa Swirl")],
        mixTool: "beater", batterColor: "#ba7d4c", icingLabel: "Chocolate Drizzle",
        toppings: [TOP("powdered_sugar", "Sugar Snow"), TOP("nuts", "Hazelnuts")]
      })
    },
    {
      id: 8, name: "Spiced Apple Raisin Cake", chapter: 1, difficulty: "Medium",
      visual: { shape: "cake", primary: "#c47d3b", accent: "#fff3d6", batterColor: "#d9a266" },
      stages: cakeWorkflow({
        chop: [ING("apple", "Tart Apples"), ING("raisins", "Golden Raisins")],
        add: [ING("flour", "Flour"), ING("brown_sugar", "Brown Sugar"), ING("butter", "Butter", "drop"), ING("egg", "Eggs", "crack"), ING("cinnamon", "Cinnamon")],
        mixTool: "whisk", batterColor: "#d49c60", icingLabel: "Cinnamon Icing",
        toppings: [TOP("caramel", "Caramel Drizzle"), TOP("nuts", "Walnuts")]
      })
    },
    {
      id: 9, name: "White Forest Snow Cake", chapter: 1, difficulty: "Chef",
      visual: { shape: "layer_cake", primary: "#fff8eb", accent: "#c62828", batterColor: "#f8ebd4" },
      stages: cakeWorkflow({
        chop: [ING("white_chocolate", "White Chocolate"), ING("cherry", "Red Cherries")],
        add: [ING("flour", "Flour"), ING("sugar", "Sugar"), ING("egg", "Eggs", "crack"), ING("cream", "Heavy Cream"), ING("vanilla", "Vanilla")],
        mixTool: "beater", batterColor: "#fff4dc", icingLabel: "Snow Whipped Cream",
        toppings: [TOP("cherry", "Cherries"), TOP("white_chocolate", "Snow Shavings")]
      })
    },
    {
      id: 10, name: "Yule Log (Bûche de Noël)", chapter: 1, difficulty: "Chef",
      visual: { shape: "yule_log", primary: "#5a321b", accent: "#3d1e0d", batterColor: "#6d3c20" },
      stages: cakeWorkflow({
        chop: [ING("chocolate", "Dark Chocolate")],
        add: [ING("flour", "Flour"), ING("sugar", "Sugar"), ING("cocoa", "Cocoa"), ING("egg", "Eggs", "crack"), ING("cream", "Whipping Cream"), ING("vanilla", "Vanilla")],
        mixTool: "beater", batterColor: "#5c3317", icingLabel: "Bark Ganache",
        toppings: [TOP("cranberry", "Holly Berries"), TOP("powdered_sugar", "Powdered Snow"), TOP("herbs", "Mint Holly")]
      })
    },

    // ==================== CHAPTER 2: FESTIVE COOKIES & GINGERBREAD (11-20) ====================
    {
      id: 11, name: "Gingerbread Men Cookies", chapter: 2, difficulty: "Easy",
      visual: { shape: "cookies", primary: "#a65b2b", accent: "#ffffff", batterColor: "#a65b2b" },
      stages: cookieWorkflow({
        add: [ING("flour", "Flour"), ING("brown_sugar", "Brown Sugar"), ING("butter", "Butter", "drop"), ING("honey", "Molasses"), ING("ginger", "Ginger"), ING("cinnamon", "Cinnamon")],
        batterColor: "#9c5527", icingLabel: "Royal Piping Icing",
        toppings: [TOP("sprinkles", "Candy Buttons"), TOP("peppermint", "Mint Dots")]
      })
    },
    {
      id: 12, name: "Christmas Sugar Stars", chapter: 2, difficulty: "Easy",
      visual: { shape: "cookies", primary: "#f2ca7d", accent: "#e53935", batterColor: "#f2ca7d" },
      stages: cookieWorkflow({
        add: [ING("flour", "Flour"), ING("sugar", "Sugar"), ING("butter", "Butter", "drop"), ING("egg", "Egg", "crack"), ING("vanilla", "Vanilla")],
        batterColor: "#f0cf89", icingLabel: "Festive Red Icing",
        toppings: [TOP("sprinkles", "Gold Stars"), TOP("powdered_sugar", "Sugar Dust")]
      })
    },
    {
      id: 13, name: "Chocolate Crinkle Cookies", chapter: 2, difficulty: "Easy",
      visual: { shape: "cookies", primary: "#3e2214", accent: "#ffffff", batterColor: "#3e2214" },
      stages: cookieWorkflow({
        add: [ING("flour", "Flour"), ING("cocoa", "Cocoa"), ING("sugar", "Sugar"), ING("egg", "Eggs", "crack"), ING("oil", "Oil"), ING("baking_powder", "Baking Powder")],
        batterColor: "#462617", icingLabel: "Snow Sugar Coat",
        toppings: [TOP("powdered_sugar", "Powdered Sugar"), TOP("chocolate", "Choco Chips")]
      })
    },
    {
      id: 14, name: "Candy Cane Mint Cookies", chapter: 2, difficulty: "Medium",
      visual: { shape: "cookies", primary: "#f7e7d0", accent: "#d32f2f", batterColor: "#f3d8b8" },
      stages: cookieWorkflow({
        chop: [ING("peppermint", "Candy Canes")],
        add: [ING("flour", "Flour"), ING("powdered_sugar", "Icing Sugar"), ING("butter", "Butter", "drop"), ING("egg", "Egg", "crack"), ING("vanilla", "Vanilla")],
        batterColor: "#f5dec0", icingLabel: "Peppermint Glaze",
        toppings: [TOP("peppermint", "Crushed Mint"), TOP("sprinkles", "Red Stripes")]
      })
    },
    {
      id: 15, name: "Scottish Shortbread Wreaths", chapter: 2, difficulty: "Easy",
      visual: { shape: "cookies", primary: "#f3d18a", accent: "#2e7d32", batterColor: "#f3d18a" },
      stages: cookieWorkflow({
        add: [ING("flour", "Flour"), ING("powdered_sugar", "Icing Sugar"), ING("butter", "Rich Butter", "drop"), ING("salt", "Pinch Salt")],
        batterColor: "#f5d796", icingLabel: "Green Wreath Icing",
        toppings: [TOP("cherry", "Red Berries"), TOP("sprinkles", "Gold Pearls")]
      })
    },
    {
      id: 16, name: "Linzer Jam Star Cookies", chapter: 2, difficulty: "Medium",
      visual: { shape: "cookies", primary: "#dfae6b", accent: "#d81b60", batterColor: "#dfae6b" },
      stages: cookieWorkflow({
        chop: [ING("nuts", "Blanched Almonds")],
        add: [ING("flour", "Flour"), ING("sugar", "Sugar"), ING("butter", "Butter", "drop"), ING("egg", "Egg Yolk", "crack"), ING("cinnamon", "Cinnamon")],
        batterColor: "#dfb271", icingLabel: "Raspberry Jam",
        toppings: [TOP("jam", "Jam Center"), TOP("powdered_sugar", "Snow Dust")]
      })
    },
    {
      id: 17, name: "Cinnamon Snickerdoodles", chapter: 2, difficulty: "Easy",
      visual: { shape: "cookies", primary: "#d9a062", accent: "#8d4925", batterColor: "#e6b87c" },
      stages: cookieWorkflow({
        add: [ING("flour", "Flour"), ING("sugar", "Sugar"), ING("butter", "Butter", "drop"), ING("egg", "Egg", "crack"), ING("cinnamon", "Cinnamon"), ING("cream", "Cream Tartar")],
        batterColor: "#e8be84", icingLabel: "Cinnamon Sugar",
        toppings: [TOP("cinnamon", "Cinnamon Dust"), TOP("caramel", "Warm Drizzle")]
      })
    },
    {
      id: 18, name: "Vanilla Almond Crescents", chapter: 2, difficulty: "Medium",
      visual: { shape: "cookies", primary: "#eed4a4", accent: "#ffffff", batterColor: "#eed4a4" },
      stages: cookieWorkflow({
        chop: [ING("nuts", "Roasted Almonds")],
        add: [ING("flour", "Flour"), ING("powdered_sugar", "Icing Sugar"), ING("butter", "Butter", "drop"), ING("vanilla", "Vanilla Bean")],
        batterColor: "#ecd09b", icingLabel: "Vanilla Sugar Coat",
        toppings: [TOP("powdered_sugar", "Snow Coat"), TOP("nuts", "Sliced Almonds")]
      })
    },
    {
      id: 19, name: "Speculoos Spiced Biscuits", chapter: 2, difficulty: "Medium",
      visual: { shape: "cookies", primary: "#99582a", accent: "#f4b400", batterColor: "#99582a" },
      stages: cookieWorkflow({
        add: [ING("flour", "Flour"), ING("brown_sugar", "Dark Brown Sugar"), ING("butter", "Butter", "drop"), ING("cinnamon", "Cinnamon"), ING("nutmeg", "Nutmeg"), ING("cardamom", "Cardamom")],
        batterColor: "#9c5928", icingLabel: "White Choc Drizzle",
        toppings: [TOP("white_chocolate", "Choc Lace"), TOP("sprinkles", "Gold Sugar")]
      })
    },
    {
      id: 20, name: "Stained Glass Holiday Cookies", chapter: 2, difficulty: "Chef",
      visual: { shape: "cookies", primary: "#edc982", accent: "#ff5252", batterColor: "#edc982" },
      stages: cookieWorkflow({
        chop: [ING("peppermint", "Hard Candies")],
        add: [ING("flour", "Flour"), ING("sugar", "Sugar"), ING("butter", "Butter", "drop"), ING("egg", "Egg", "crack"), ING("lemon", "Lemon Zest")],
        batterColor: "#efd08f", icingLabel: "Frosting Trim",
        toppings: [TOP("sprinkles", "Jewel Sugar"), TOP("powdered_sugar", "Snow Rim")]
      })
    },

    // ==================== CHAPTER 3: PUDDINGS, PIES & TARTS (21-30) ====================
    {
      id: 21, name: "Traditional Christmas Pudding", chapter: 3, difficulty: "Medium",
      visual: { shape: "pudding", primary: "#4f2715", accent: "#fffdf8", batterColor: "#5c2e19" },
      stages: piePuddingWorkflow({
        chop: [ING("dried_fruit", "Mixed Peel"), ING("apple", "Grated Apple")],
        add: [ING("flour", "Flour"), ING("bread", "Breadcrumbs"), ING("brown_sugar", "Dark Sugar"), ING("raisins", "Currants"), ING("egg", "Eggs", "crack"), ING("cinnamon", "Mixed Spice")],
        batterColor: "#5d301a", steam: true, icingLabel: "Brandy Butter Cream",
        toppings: [TOP("cherry", "Red Berries"), TOP("herbs", "Holly Sprig")]
      })
    },
    {
      id: 22, name: "Classic Christmas Apple Pie", chapter: 3, difficulty: "Easy",
      visual: { shape: "pie", primary: "#d99b52", accent: "#fff3d6", batterColor: "#e6b873" },
      stages: piePuddingWorkflow({
        chop: [ING("apple", "Crisp Apples"), ING("lemon", "Lemon Juice")],
        add: [ING("sugar", "Sugar"), ING("cinnamon", "Cinnamon"), ING("nutmeg", "Nutmeg"), ING("butter", "Butter", "drop"), ING("flour", "Flour")],
        cookFilling: true, cookItems: [ING("apple", "Sliced Apples", "drop"), ING("sugar", "Cinnamon Sugar", "pour")],
        rollCrust: true, icingLabel: "Egg Wash & Sugar",
        toppings: [TOP("caramel", "Caramel"), TOP("cream", "Whipped Cream")]
      })
    },
    {
      id: 23, name: "Festive Mince Pies", chapter: 3, difficulty: "Medium",
      visual: { shape: "pie", primary: "#d59a53", accent: "#ffffff", batterColor: "#6d3b1e" },
      stages: piePuddingWorkflow({
        chop: [ING("apple", "Bramley Apple"), ING("raisins", "Sultanas")],
        add: [ING("brown_sugar", "Brown Sugar"), ING("butter", "Butter", "drop"), ING("cinnamon", "Spice"), ING("orange", "Orange Zest")],
        batterColor: "#6d3b1e", rollCrust: true, icingLabel: "Icing Dust",
        toppings: [TOP("powdered_sugar", "Snow Dust"), TOP("cranberry", "Cranberries")]
      })
    },
    {
      id: 24, name: "Holiday Pecan Pie", chapter: 3, difficulty: "Medium",
      visual: { shape: "pie", primary: "#8c4a1d", accent: "#f5d08a", batterColor: "#a65b25" },
      stages: piePuddingWorkflow({
        chop: [ING("nuts", "Pecan Halves")],
        add: [ING("maple_syrup", "Maple Syrup"), ING("brown_sugar", "Brown Sugar"), ING("butter", "Melted Butter", "drop"), ING("egg", "Eggs", "crack"), ING("vanilla", "Vanilla")],
        batterColor: "#9c511d", rollCrust: true, icingLabel: "Maple Glaze",
        toppings: [TOP("nuts", "Whole Pecans"), TOP("whipped_cream", "Cream Dollop")]
      })
    },
    {
      id: 25, name: "Spiced Pumpkin Pie", chapter: 3, difficulty: "Easy",
      visual: { shape: "pie", primary: "#d96b1f", accent: "#fffdf8", batterColor: "#e67e22" },
      stages: piePuddingWorkflow({
        chop: [ING("pumpkin", "Sweet Pumpkin")],
        add: [ING("cream", "Evaporated Cream"), ING("brown_sugar", "Brown Sugar"), ING("egg", "Eggs", "crack"), ING("cinnamon", "Pumpkin Spice")],
        batterColor: "#e67e22", rollCrust: true, icingLabel: "Whipped Cream",
        toppings: [TOP("whipped_cream", "Cream Swirl"), TOP("cinnamon", "Nutmeg Dust")]
      })
    },
    {
      id: 26, name: "Ruby Cranberry Tart", chapter: 3, difficulty: "Chef",
      visual: { shape: "pie", primary: "#b71c1c", accent: "#ffd54f", batterColor: "#c62828" },
      stages: piePuddingWorkflow({
        chop: [ING("cranberry", "Fresh Cranberries"), ING("orange", "Blood Orange")],
        add: [ING("sugar", "Sugar"), ING("butter", "Butter", "drop"), ING("egg", "Eggs", "crack"), ING("cream", "Cream")],
        cookFilling: true, cookItems: [ING("cranberry", "Cranberries", "drop"), ING("sugar", "Sugar", "pour")],
        rollCrust: true, icingLabel: "Orange Curd",
        toppings: [TOP("cranberry", "Sugared Berries"), TOP("herbs", "Rosemary")]
      })
    },
    {
      id: 27, name: "Sticky Toffee Pudding", chapter: 3, difficulty: "Medium",
      visual: { shape: "pudding", primary: "#6e3819", accent: "#d9822b", batterColor: "#7c4221" },
      stages: piePuddingWorkflow({
        chop: [ING("dried_fruit", "Medjool Dates")],
        add: [ING("flour", "Flour"), ING("brown_sugar", "Muscovado"), ING("butter", "Butter", "drop"), ING("egg", "Eggs", "crack"), ING("vanilla", "Vanilla")],
        batterColor: "#784020", steam: true, icingLabel: "Warm Toffee Sauce",
        toppings: [TOP("caramel", "Extra Toffee"), TOP("cream", "Vanilla Cream")]
      })
    },
    {
      id: 28, name: "Winter Bread & Butter Pudding", chapter: 3, difficulty: "Easy",
      visual: { shape: "pudding", primary: "#e0aa58", accent: "#fff3d6", batterColor: "#f3cf8a" },
      stages: piePuddingWorkflow({
        chop: [ING("bread", "Brioche Slices")],
        add: [ING("milk", "Milk"), ING("cream", "Cream"), ING("egg", "Eggs", "crack"), ING("sugar", "Sugar"), ING("raisins", "Raisins"), ING("nutmeg", "Nutmeg")],
        batterColor: "#f5d796", icingLabel: "Vanilla Custard",
        toppings: [TOP("powdered_sugar", "Icing Sugar"), TOP("raisins", "Sultanas")]
      })
    },
    {
      id: 29, name: "Warm Cherry Cobbler", chapter: 3, difficulty: "Medium",
      visual: { shape: "pie", primary: "#a51c30", accent: "#f2c67a", batterColor: "#b71c1c" },
      stages: piePuddingWorkflow({
        chop: [ING("cherry", "Sweet Cherries")],
        add: [ING("sugar", "Sugar"), ING("flour", "Flour"), ING("butter", "Butter", "drop"), ING("milk", "Milk"), ING("vanilla", "Almond Vanilla")],
        cookFilling: true, cookItems: [ING("cherry", "Cherries", "drop"), ING("sugar", "Sugar", "pour")],
        icingLabel: "Creamy Drizzle",
        toppings: [TOP("cream", "Sweet Cream"), TOP("nuts", "Flaked Almonds")]
      })
    },
    {
      id: 30, name: "Dark Chocolate Ganache Tart", chapter: 3, difficulty: "Chef",
      visual: { shape: "pie", primary: "#3b1d0e", accent: "#ffd54f", batterColor: "#4a2512" },
      stages: piePuddingWorkflow({
        chop: [ING("chocolate", "70% Dark Choc")],
        add: [ING("cream", "Double Cream"), ING("butter", "Butter", "drop"), ING("salt", "Sea Salt"), ING("vanilla", "Vanilla")],
        cookFilling: true, cookItems: [ING("cream", "Hot Cream", "pour"), ING("chocolate", "Chopped Choc", "drop")],
        rollCrust: true, icingLabel: "Glossy Ganache",
        toppings: [TOP("pomegranate", "Pomegranate"), TOP("sprinkles", "Gold Leaf")]
      })
    },

    // ==================== CHAPTER 4: CUPCAKES, DONUTS & BREAKFAST (31-40) ====================
    {
      id: 31, name: "Snowman Vanilla Cupcakes", chapter: 4, difficulty: "Easy",
      visual: { shape: "cupcake", primary: "#f2c97d", accent: "#ffffff", batterColor: "#f6dfa8" },
      stages: breakfastDonutWorkflow({
        add: [ING("flour", "Flour"), ING("sugar", "Sugar"), ING("butter", "Butter", "drop"), ING("egg", "Eggs", "crack"), ING("milk", "Milk"), ING("vanilla", "Vanilla")],
        batterColor: "#f6e0a6", icingLabel: "Snow Frosting",
        toppings: [TOP("marshmallows", "Snowman Top"), TOP("sprinkles", "Snowflakes")]
      })
    },
    {
      id: 32, name: "Reindeer Chocolate Cupcakes", chapter: 4, difficulty: "Easy",
      visual: { shape: "cupcake", primary: "#5c3317", accent: "#8d5524", batterColor: "#5c3317" },
      stages: breakfastDonutWorkflow({
        add: [ING("flour", "Flour"), ING("cocoa", "Cocoa"), ING("sugar", "Sugar"), ING("egg", "Eggs", "crack"), ING("milk", "Milk"), ING("oil", "Oil")],
        batterColor: "#5d3620", icingLabel: "Choco Frosting",
        toppings: [TOP("cherry", "Red Nose"), TOP("chocolate", "Antlers")]
      })
    },
    {
      id: 33, name: "Glazed Holiday Donuts", chapter: 4, difficulty: "Medium",
      visual: { shape: "donut", primary: "#d99a54", accent: "#e53935", batterColor: "#f2d29b" },
      stages: breakfastDonutWorkflow({
        add: [ING("flour", "Flour"), ING("yeast", "Yeast"), ING("sugar", "Sugar"), ING("milk", "Warm Milk"), ING("butter", "Butter", "drop"), ING("egg", "Egg", "crack")],
        batterColor: "#f2d29b", roll: true, fry: true, cookTitle: "Fry Donuts in Oil",
        cookItems: [ING("oil", "Frying Oil", "pour")], icingLabel: "Strawberry Glaze",
        toppings: [TOP("sprinkles", "Holiday Sprinkles"), TOP("white_chocolate", "Drizzle")]
      })
    },
    {
      id: 34, name: "Frosted Cinnamon Rolls", chapter: 4, difficulty: "Medium",
      visual: { shape: "bundt", primary: "#d69249", accent: "#fffdf8", batterColor: "#e6c38c" },
      stages: breakfastDonutWorkflow({
        add: [ING("flour", "Bread Flour"), ING("yeast", "Yeast"), ING("milk", "Warm Milk"), ING("butter", "Butter", "drop"), ING("brown_sugar", "Brown Sugar"), ING("cinnamon", "Cinnamon")],
        batterColor: "#e6c38c", roll: true, icingLabel: "Cream Cheese Glaze",
        toppings: [TOP("cream_cheese", "Swirl Icing"), TOP("nuts", "Pecans")]
      })
    },
    {
      id: 35, name: "Fluffy Christmas Pancakes", chapter: 4, difficulty: "Easy",
      visual: { shape: "pancake", primary: "#d99245", accent: "#c62828", batterColor: "#f2d699" },
      stages: breakfastDonutWorkflow({
        add: [ING("flour", "Flour"), ING("baking_powder", "Baking Powder"), ING("sugar", "Sugar"), ING("egg", "Egg", "crack"), ING("milk", "Milk"), ING("vanilla", "Vanilla")],
        batterColor: "#f4da9c", fry: true, cookTitle: "Griddle Golden Pancakes",
        cookItems: [ING("butter", "Melting Butter", "drop")], icingLabel: "Maple Syrup",
        toppings: [TOP("maple_syrup", "Maple Pour"), TOP("strawberry", "Berries"), TOP("whipped_cream", "Cream")]
      })
    },
    {
      id: 36, name: "Spiced Eggnog Waffles", chapter: 4, difficulty: "Medium",
      visual: { shape: "pancake", primary: "#e0a553", accent: "#fff8e7", batterColor: "#f3d592" },
      stages: breakfastDonutWorkflow({
        add: [ING("flour", "Flour"), ING("milk", "Eggnog Cream"), ING("egg", "Eggs", "crack"), ING("butter", "Butter", "drop"), ING("nutmeg", "Nutmeg"), ING("cinnamon", "Cinnamon")],
        batterColor: "#f3d592", fry: true, cookTitle: "Crisp on Waffle Pan",
        cookItems: [ING("butter", "Butter", "drop")], icingLabel: "Nutmeg Syrup",
        toppings: [TOP("whipped_cream", "Whipped Cream"), TOP("powdered_sugar", "Snow Dust")]
      })
    },
    {
      id: 37, name: "Cranberry Orange Muffins", chapter: 4, difficulty: "Easy",
      visual: { shape: "cupcake", primary: "#e3a65b", accent: "#c62828", batterColor: "#f2ca85" },
      stages: breakfastDonutWorkflow({
        chop: [ING("cranberry", "Cranberries"), ING("orange", "Orange Peel")],
        add: [ING("flour", "Flour"), ING("sugar", "Sugar"), ING("egg", "Egg", "crack"), ING("yogurt", "Yogurt"), ING("oil", "Oil")],
        batterColor: "#f2ca85", icingLabel: "Citrus Glaze",
        toppings: [TOP("cranberry", "Cranberries"), TOP("sugar", "Sparkling Sugar")]
      })
    },
    {
      id: 38, name: "Gingerbread Cream Scones", chapter: 4, difficulty: "Medium",
      visual: { shape: "cookies", primary: "#b87439", accent: "#ffffff", batterColor: "#b87439" },
      stages: breakfastDonutWorkflow({
        add: [ING("flour", "Flour"), ING("butter", "Cold Butter", "drop"), ING("brown_sugar", "Brown Sugar"), ING("cream", "Cream"), ING("ginger", "Ginger"), ING("cinnamon", "Cinnamon")],
        batterColor: "#b87439", roll: true, icingLabel: "Vanilla Glaze",
        toppings: [TOP("jam", "Berry Jam"), TOP("cream", "Clotted Cream")]
      })
    },
    {
      id: 39, name: "Festive Brioche French Toast", chapter: 4, difficulty: "Easy",
      visual: { shape: "pancake", primary: "#d98f43", accent: "#fff3d6", batterColor: "#f2cd82" },
      stages: breakfastDonutWorkflow({
        chop: [ING("bread", "Thick Brioche"), ING("strawberry", "Fresh Berries")],
        add: [ING("egg", "Eggs", "crack"), ING("milk", "Milk"), ING("cinnamon", "Cinnamon"), ING("vanilla", "Vanilla"), ING("sugar", "Sugar")],
        batterColor: "#f2cd82", fry: true, cookTitle: "Pan-Toast in Butter",
        cookItems: [ING("butter", "Butter", "drop")], icingLabel: "Warm Maple",
        toppings: [TOP("maple_syrup", "Syrup"), TOP("powdered_sugar", "Icing Snow")]
      })
    },
    {
      id: 40, name: "Cinnamon Apple Fritters", chapter: 4, difficulty: "Chef",
      visual: { shape: "donut", primary: "#bd7433", accent: "#fff8e7", batterColor: "#e8c484" },
      stages: breakfastDonutWorkflow({
        chop: [ING("apple", "Honeycrisp Apples")],
        add: [ING("flour", "Flour"), ING("sugar", "Sugar"), ING("egg", "Egg", "crack"), ING("milk", "Milk"), ING("cinnamon", "Cinnamon")],
        batterColor: "#e8c484", fry: true, cookTitle: "Crisp Fry Fritters",
        cookItems: [ING("oil", "Hot Oil", "pour")], icingLabel: "Vanilla Drizzle",
        toppings: [TOP("powdered_sugar", "Sugar Glaze"), TOP("cinnamon", "Cinnamon")]
      })
    },

    // ==================== CHAPTER 5: BROWNIES, FUDGE & CHOCOLATES (41-50) ====================
    {
      id: 41, name: "Christmas Fudge Brownies", chapter: 5, difficulty: "Easy",
      visual: { shape: "brownie", primary: "#3b1c0e", accent: "#c62828", batterColor: "#4e2816" },
      stages: cakeWorkflow({
        chop: [ING("chocolate", "Dark Chocolate"), ING("nuts", "Walnuts")],
        add: [ING("butter", "Melted Butter", "drop"), ING("sugar", "Sugar"), ING("egg", "Eggs", "crack"), ING("cocoa", "Cocoa"), ING("flour", "Flour")],
        mixTool: "whisk", batterColor: "#4a2414", icingLabel: "Chocolate Ganache",
        toppings: [TOP("sprinkles", "Red & Green Stars"), TOP("powdered_sugar", "Snow Dust")]
      })
    },
    {
      id: 42, name: "Peppermint Bark Brownies", chapter: 5, difficulty: "Medium",
      visual: { shape: "brownie", primary: "#432112", accent: "#fff8f8", batterColor: "#4e2816" },
      stages: cakeWorkflow({
        chop: [ING("peppermint", "Candy Canes"), ING("white_chocolate", "White Choc")],
        add: [ING("chocolate", "Dark Choc"), ING("butter", "Butter", "drop"), ING("sugar", "Sugar"), ING("egg", "Eggs", "crack"), ING("flour", "Flour")],
        mixTool: "beater", batterColor: "#482414", icingLabel: "White Peppermint Layer",
        toppings: [TOP("peppermint", "Candy Shards"), TOP("chocolate", "Choc Drizzle")]
      })
    },
    {
      id: 43, name: "Velvet Chocolate Truffles", chapter: 5, difficulty: "Medium",
      visual: { shape: "cookies", primary: "#3a1b0d", accent: "#ffd54f", batterColor: "#4a2514" },
      stages: [
        { type: "chop", title: "Finely Chop Chocolate", hint: "Chop dark chocolate finely on the board.", items: [ING("chocolate", "Couverture Choc")] },
        { type: "cook", title: "Melt Into Silky Ganache", hint: "Warm cream in the pot and stir chocolate smooth!", vessel: "pot", needStir: true, items: [ING("cream", "Heavy Cream", "pour"), ING("butter", "Butter", "drop"), ING("vanilla", "Vanilla", "pour")] },
        { type: "roll", title: "Shape Truffle Spheres", hint: "Roll chilled ganache into smooth spheres!", cutShapes: false },
        { type: "decorate", title: "Dust & Coat Truffles", hint: "Coat in cocoa and add festive gold sprinkles!", icingLabel: "Cocoa Dust", icingColor: "#5d3a24", toppings: [TOP("cocoa", "Cocoa Powder"), TOP("sprinkles", "Gold Dust"), TOP("nuts", "Crushed Pistachio")] },
        { type: "serve", title: "Present Truffle Box", hint: "Plate your artisan truffles!" }
      ]
    },
    {
      id: 44, name: "White Chocolate Cranberry Fudge", chapter: 5, difficulty: "Medium",
      visual: { shape: "brownie", primary: "#fff3d6", accent: "#c62828", batterColor: "#fff3d6" },
      stages: [
        { type: "chop", title: "Chop Cranberries & Pistachios", hint: "Chop festive berries and nuts.", items: [ING("cranberry", "Dried Cranberries"), ING("nuts", "Nuts")] },
        { type: "cook", title: "Melt White Chocolate Fudge", hint: "Melt white chocolate, condensed milk & butter smoothly!", vessel: "pot", needStir: true, items: [ING("white_chocolate", "White Choc", "drop"), ING("milk", "Sweet Milk", "pour"), ING("butter", "Butter", "drop")] },
        { type: "transfer", title: "Pour Into Fudge Tin", hint: "Pour warm fudge into the lined tin.", target: "cake_tin" },
        { type: "decorate", title: "Swirl Berries & Nuts", hint: "Press ruby cranberries and nuts over top!", icingLabel: "White Satin", icingColor: "#fff8e7", toppings: [TOP("cranberry", "Cranberries"), TOP("nuts", "Pistachios")] },
        { type: "serve", title: "Serve Cut Squares", hint: "Serve festive fudge squares!" }
      ]
    },
    {
      id: 45, name: "Salted Caramel Brownie Squares", chapter: 5, difficulty: "Medium",
      visual: { shape: "brownie", primary: "#4c2614", accent: "#d9822b", batterColor: "#4c2614" },
      stages: cakeWorkflow({
        add: [ING("chocolate", "Dark Choc"), ING("butter", "Butter", "drop"), ING("caramel", "Salted Caramel"), ING("sugar", "Sugar"), ING("egg", "Eggs", "crack"), ING("flour", "Flour")],
        mixTool: "beater", batterColor: "#522a17", icingLabel: "Salted Caramel",
        toppings: [TOP("caramel", "Caramel Swirl"), TOP("salt", "Flaky Sea Salt")]
      })
    },
    {
      id: 46, name: "Molten Chocolate Lava Cakes", chapter: 5, difficulty: "Chef",
      visual: { shape: "cupcake", primary: "#3a1a0d", accent: "#5c2b16", batterColor: "#462010" },
      stages: cakeWorkflow({
        chop: [ING("chocolate", "Bittersweet Choc")],
        add: [ING("butter", "Butter", "drop"), ING("egg", "Eggs", "crack"), ING("sugar", "Sugar"), ING("flour", "Flour"), ING("vanilla", "Vanilla")],
        mixTool: "whisk", batterColor: "#462010", bakeMs: 3000, icingLabel: "Dusting Snow",
        toppings: [TOP("powdered_sugar", "Powdered Sugar"), TOP("strawberry", "Raspberries")]
      })
    },
    {
      id: 47, name: "Holiday Chocolate Éclairs", chapter: 5, difficulty: "Chef",
      visual: { shape: "yule_log", primary: "#d9a25f", accent: "#3b1c0e", batterColor: "#f2d29b" },
      stages: breakfastDonutWorkflow({
        add: [ING("flour", "Flour"), ING("butter", "Butter", "drop"), ING("milk", "Water & Milk"), ING("egg", "Eggs", "crack"), ING("cream", "Pastry Cream")],
        batterColor: "#f2d29b", roll: false, icingLabel: "Glossy Choc Glaze",
        toppings: [TOP("chocolate", "Dark Glaze"), TOP("sprinkles", "Gold Flakes")]
      })
    },
    {
      id: 48, name: "Christmas Profiterole Tree", chapter: 5, difficulty: "Chef",
      visual: { shape: "cake", primary: "#d89c56", accent: "#4e2a17", batterColor: "#f3d592" },
      stages: cakeWorkflow({
        add: [ING("flour", "Flour"), ING("butter", "Butter", "drop"), ING("egg", "Eggs", "crack"), ING("cream", "Vanilla Cream"), ING("caramel", "Spun Sugar")],
        mixTool: "beater", batterColor: "#f3d592", icingLabel: "Caramel & Choc",
        toppings: [TOP("chocolate", "Choc Drizzle"), TOP("sprinkles", "Gold Stars")]
      })
    },
    {
      id: 49, name: "Hot Cocoa Bombs", chapter: 5, difficulty: "Medium",
      visual: { shape: "pudding", primary: "#4b2514", accent: "#ffffff", batterColor: "#4b2514" },
      stages: [
        { type: "chop", title: "Temper Chocolate", hint: "Chop couverture chocolate into fine shards.", items: [ING("chocolate", "Milk Chocolate"), ING("peppermint", "Mini Mint")] },
        { type: "cook", title: "Melt Glossy Chocolate", hint: "Melt chocolate smoothly in the pot!", vessel: "pot", needStir: true, items: [ING("chocolate", "Chocolate", "drop"), ING("cocoa", "Cocoa Mix", "pour")] },
        { type: "transfer", title: "Fill & Seal Cocoa Spheres", hint: "Pour into sphere moulds with marshmallows!", target: "pudding_mould" },
        { type: "decorate", title: "Drizzle & Sparkle", hint: "Drizzle white chocolate and festive sprinkles!", icingLabel: "White Drizzle", icingColor: "#fff8e7", toppings: [TOP("marshmallows", "Marshmallows"), TOP("sprinkles", "Holiday Sprinkles")] },
        { type: "serve", title: "Serve Cocoa Bombs", hint: "Present your magic cocoa bombs!" }
      ]
    },
    {
      id: 50, name: "Festive Spiced Rum Balls", chapter: 5, difficulty: "Easy",
      visual: { shape: "cookies", primary: "#4a2413", accent: "#c69258", batterColor: "#572c18" },
      stages: [
        { type: "chop", title: "Crush Biscuits & Nuts", hint: "Chop biscuits and pecans finely.", items: [ING("nuts", "Pecans"), ING("chocolate", "Dark Choc")] },
        { type: "add", title: "Mix Cocoa & Honey", hint: "Add cocoa, honey, and spices to the bowl.", items: [ING("cocoa", "Cocoa"), ING("honey", "Honey"), ING("cinnamon", "Spice"), ING("vanilla", "Vanilla Essence")] },
        { type: "mix", title: "Bind Rich Mixture", hint: "Stir until thick truffle dough forms.", tool: "spoon", targetColor: "#4e2514" },
        { type: "roll", title: "Roll Bite-Size Spheres", hint: "Roll into neat bite-size festive balls!", cutShapes: false },
        { type: "decorate", title: "Coat in Sprinkles", hint: "Roll in cocoa, coconut, or sprinkles!", icingLabel: "Cocoa Coat", icingColor: "#5d3a24", toppings: [TOP("sprinkles", "Sprinkles"), TOP("powdered_sugar", "Snow Sugar")] },
        { type: "serve", title: "Serve Festive Bites", hint: "Arrange on your holiday platter!" }
      ]
    },

    // ==================== CHAPTER 6: ROAST POULTRY & HOLIDAY MAINS (51-60) ====================
    {
      id: 51, name: "Herb-Roasted Christmas Chicken", chapter: 6, difficulty: "Medium",
      visual: { shape: "roast_poultry", primary: "#c97434", accent: "#2e7d32", batterColor: "#b46b28" },
      stages: roastMainWorkflow({
        chop: [ING("garlic", "Garlic Cloves"), ING("herbs", "Rosemary & Thyme"), ING("lemon", "Lemon")],
        add: [ING("butter", "Soft Butter", "drop"), ING("oil", "Olive Oil"), ING("salt", "Sea Salt"), ING("pepper", "Black Pepper"), ING("paprika", "Paprika")],
        searItems: [ING("chicken", "Whole Chicken", "drop"), ING("butter", "Herb Butter", "drop")],
        icingLabel: "Garlic Herb Butter", toppings: [TOP("herbs", "Fresh Rosemary"), TOP("lemon", "Lemon Wedges")]
      })
    },
    {
      id: 52, name: "Honey-Glazed Roast Turkey", chapter: 6, difficulty: "Chef",
      visual: { shape: "roast_poultry", primary: "#be6626", accent: "#d32f2f", batterColor: "#d97706" },
      stages: roastMainWorkflow({
        chop: [ING("onion", "Onions"), ING("carrot", "Carrots"), ING("herbs", "Sage & Thyme")],
        add: [ING("honey", "Golden Honey"), ING("butter", "Butter", "drop"), ING("orange", "Orange Juice"), ING("salt", "Salt"), ING("pepper", "Pepper")],
        searItems: [ING("turkey", "Turkey Breast", "drop"), ING("butter", "Honey Butter", "drop")],
        icingLabel: "Honey Citrus Glaze", toppings: [TOP("cranberry", "Cranberries"), TOP("herbs", "Sage Leaves")]
      })
    },
    {
      id: 53, name: "Garlic Butter Grilled Chicken", chapter: 6, difficulty: "Easy",
      visual: { shape: "roast_poultry", primary: "#d17e3a", accent: "#ffd54f", batterColor: "#eab308" },
      stages: [
        { type: "chop", title: "Mince Garlic & Parsley", hint: "Chop garlic, herbs, and lemon cleanly.", items: [ING("garlic", "Garlic"), ING("herbs", "Parsley"), ING("lemon", "Lemon")] },
        { type: "add", title: "Season Chicken", hint: "Coat chicken with olive oil, pepper & paprika.", items: [ING("chicken", "Chicken Cuts", "drop"), ING("oil", "Olive Oil"), ING("salt", "Salt"), ING("pepper", "Pepper")] },
        { type: "cook", title: "Grill With Char Marks", hint: "Sear on the hot grill pan and baste with garlic butter!", vessel: "grill", needStir: true, items: [ING("butter", "Garlic Butter", "drop")] },
        { type: "decorate", title: "Herb Butter Finish", hint: "Brush melted butter and add lemon & herbs!", icingLabel: "Garlic Butter", icingColor: "#ffd54f", toppings: [TOP("lemon", "Grilled Lemon"), TOP("herbs", "Parsley")] },
        { type: "serve", title: "Serve Grilled Chicken", hint: "Plate hot off the grill!" }
      ]
    },
    {
      id: 54, name: "Orange Rosemary Roast Duck", chapter: 6, difficulty: "Chef",
      visual: { shape: "roast_poultry", primary: "#a64c22", accent: "#fb8c00", batterColor: "#c25e1a" },
      stages: roastMainWorkflow({
        chop: [ING("orange", "Sweet Oranges"), ING("herbs", "Rosemary"), ING("garlic", "Garlic")],
        add: [ING("honey", "Honey"), ING("orange", "Orange Glaze"), ING("cinnamon", "Five Spice"), ING("salt", "Salt")],
        searItems: [ING("duck", "Duck Breast", "drop"), ING("oil", "Oil", "pour")],
        icingLabel: "Bigarade Orange Glaze", toppings: [TOP("orange", "Orange Slices"), TOP("herbs", "Rosemary")]
      })
    },
    {
      id: 55, name: "Spiced Roast Cornish Hen", chapter: 6, difficulty: "Medium",
      visual: { shape: "roast_poultry", primary: "#c76e2e", accent: "#c62828", batterColor: "#b45309" },
      stages: roastMainWorkflow({
        chop: [ING("garlic", "Garlic"), ING("onion", "Shallots")],
        add: [ING("butter", "Butter", "drop"), ING("chili_powder", "Smoked Chili"), ING("honey", "Honey"), ING("salt", "Salt")],
        searItems: [ING("chicken", "Cornish Hen", "drop"), ING("butter", "Spiced Butter", "drop")],
        icingLabel: "Spiced Pan Jus", toppings: [TOP("pomegranate", "Pomegranate"), TOP("herbs", "Thyme")]
      })
    },
    {
      id: 56, name: "Stuffed Chicken Roulade", chapter: 6, difficulty: "Chef",
      visual: { shape: "roast_meat", primary: "#d68a49", accent: "#2e7d32", batterColor: "#f3d592" },
      stages: roastMainWorkflow({
        chop: [ING("mushroom", "Mushrooms"), ING("herbs", "Spinach & Herbs"), ING("garlic", "Garlic")],
        add: [ING("chicken", "Chicken Fillet", "drop"), ING("cheese", "Cheese"), ING("butter", "Butter", "drop"), ING("pepper", "Pepper")],
        searItems: [ING("chicken", "Rolled Roulade", "drop"), ING("butter", "Butter", "drop")],
        icingLabel: "Creamy Herb Sauce", toppings: [TOP("herbs", "Thyme"), TOP("cranberry", "Cranberries")]
      })
    },
    {
      id: 57, name: "Maple Mustard Glazed Ham", chapter: 6, difficulty: "Medium",
      visual: { shape: "roast_meat", primary: "#b8452e", accent: "#f4b400", batterColor: "#d97706" },
      stages: roastMainWorkflow({
        chop: [ING("orange", "Orange Peel"), ING("herbs", "Cloves & Herbs")],
        add: [ING("maple_syrup", "Maple Syrup"), ING("brown_sugar", "Brown Sugar"), ING("honey", "Honey Mustard"), ING("cinnamon", "Clove Spice")],
        searItems: [ING("pork", "Holiday Ham", "drop"), ING("maple_syrup", "Maple Glaze", "pour")],
        icingLabel: "Shiny Maple Glaze", toppings: [TOP("cherry", "Pineapple & Cherry"), TOP("herbs", "Rosemary")]
      })
    },
    {
      id: 58, name: "Garlic Herb Roast Beef", chapter: 6, difficulty: "Chef",
      visual: { shape: "roast_meat", primary: "#7c3222", accent: "#5d2e18", batterColor: "#6d3a24" },
      stages: roastMainWorkflow({
        chop: [ING("garlic", "Garlic"), ING("herbs", "Rosemary")],
        add: [ING("oil", "Olive Oil"), ING("pepper", "Cracked Pepper"), ING("salt", "Coarse Salt"), ING("butter", "Butter", "drop")],
        searItems: [ING("beef", "Beef Rib Roast", "drop"), ING("oil", "Sear Oil", "pour")],
        icingLabel: "Rich Red Wine Jus", toppings: [TOP("herbs", "Thyme Sprigs"), TOP("garlic", "Roast Garlic")]
      })
    },
    {
      id: 59, name: "Herb-Crusted Rack of Lamb", chapter: 6, difficulty: "Master",
      visual: { shape: "roast_meat", primary: "#8f3b26", accent: "#43a047", batterColor: "#43a047" },
      stages: roastMainWorkflow({
        chop: [ING("herbs", "Mint & Parsley"), ING("garlic", "Garlic")],
        add: [ING("bread", "Herb Crumbs"), ING("oil", "Olive Oil"), ING("salt", "Salt"), ING("pepper", "Pepper")],
        searItems: [ING("lamb", "Rack of Lamb", "drop"), ING("butter", "Butter", "drop")],
        icingLabel: "Mint Herb Crust", toppings: [TOP("herbs", "Fresh Mint"), TOP("pomegranate", "Jewel Seeds")]
      })
    },
    {
      id: 60, name: "Cranberry Glazed Pork Loin", chapter: 6, difficulty: "Medium",
      visual: { shape: "roast_meat", primary: "#c46d42", accent: "#b71c1c", batterColor: "#b71c1c" },
      stages: roastMainWorkflow({
        chop: [ING("cranberry", "Cranberries"), ING("apple", "Tart Apple")],
        add: [ING("honey", "Honey"), ING("oil", "Olive Oil"), ING("herbs", "Rosemary"), ING("salt", "Salt")],
        searItems: [ING("pork", "Pork Tenderloin", "drop"), ING("butter", "Butter", "drop")],
        icingLabel: "Ruby Cranberry Glaze", toppings: [TOP("cranberry", "Glazed Berries"), TOP("herbs", "Rosemary")]
      })
    },

    // ==================== CHAPTER 7: KERALA FESTIVE SPECIALS (61-70) ====================
    {
      id: 61, name: "Kerala Chicken Biryani", chapter: 7, difficulty: "Chef",
      visual: { shape: "biryani", primary: "#f2c96d", accent: "#b45309", batterColor: "#eab308" },
      stages: savoryPotWorkflow({
        chop: [ING("onion", "Shallots & Onion"), ING("tomato", "Tomatoes"), ING("ginger", "Ginger"), ING("garlic", "Garlic"), ING("curry_leaves", "Curry Leaves")],
        cookTitle: "Cook Masala & Layer Basmati Rice",
        cookItems: [ING("ghee", "Pure Ghee", "drop"), ING("chicken", "Chicken", "drop"), ING("garam_masala", "Kerala Masala", "pour"), ING("turmeric", "Turmeric", "pour"), ING("yogurt", "Curd", "pour"), ING("rice", "Jeerakasala Rice", "pour")],
        bakeAfter: true, bakeTitle: "Dum Seal Biryani", icingLabel: "Saffron Ghee",
        toppings: [TOP("nuts", "Fried Cashews"), TOP("raisins", "Golden Raisins"), TOP("curry_leaves", "Crisp Curry Leaves")]
      })
    },
    {
      id: 62, name: "Kerala Rich Plum Cake", chapter: 7, difficulty: "Medium",
      visual: { shape: "cake", primary: "#5a2712", accent: "#d9822b", batterColor: "#632d16" },
      stages: cakeWorkflow({
        chop: [ING("raisins", "Black Raisins"), ING("nuts", "Cashews"), ING("orange", "Candied Peel")],
        add: [ING("flour", "Maida Flour"), ING("brown_sugar", "Caramel Sugar"), ING("butter", "Butter", "drop"), ING("egg", "Eggs", "crack"), ING("cardamom", "Cardamom"), ING("cinnamon", "Cinnamon & Clove")],
        mixTool: "beater", batterColor: "#5e2a14", icingLabel: "Caramel Rumless Glaze",
        toppings: [TOP("nuts", "Roasted Cashews"), TOP("cherry", "Glazed Cherries")]
      })
    },
    {
      id: 63, name: "Appam & Kerala Chicken Stew", chapter: 7, difficulty: "Medium",
      visual: { shape: "curry_stew", primary: "#fff7e6", accent: "#2e7d32", batterColor: "#fff8eb" },
      stages: savoryPotWorkflow({
        chop: [ING("potato", "Potatoes"), ING("carrot", "Carrots"), ING("onion", "Onions"), ING("ginger", "Ginger"), ING("curry_leaves", "Curry Leaves")],
        cookTitle: "Simmer Coconut Milk Stew",
        cookItems: [ING("coconut_milk", "Coconut Milk", "pour"), ING("chicken", "Tender Chicken", "drop"), ING("cardamom", "Whole Spices", "pour"), ING("pepper", "White Pepper", "pour"), ING("oil", "Coconut Oil", "pour")],
        icingLabel: "Thick Coconut Cream",
        toppings: [TOP("curry_leaves", "Curry Leaves"), TOP("bread", "Lacy Appam")]
      })
    },
    {
      id: 64, name: "Malabar Mutton Roast", chapter: 7, difficulty: "Chef",
      visual: { shape: "curry_stew", primary: "#632216", accent: "#2e7d32", batterColor: "#6e2618" },
      stages: savoryPotWorkflow({
        chop: [ING("onion", "Sliced Onions"), ING("ginger", "Ginger"), ING("garlic", "Garlic"), ING("curry_leaves", "Curry Leaves")],
        vessel: "pan", cookTitle: "Slow-Roast Spiced Mutton",
        cookItems: [ING("lamb", "Tender Mutton", "drop"), ING("oil", "Coconut Oil", "pour"), ING("chili_powder", "Chili Powder", "pour"), ING("garam_masala", "Garam Masala", "pour"), ING("pepper", "Black Pepper", "pour")],
        icingLabel: "Roasted Masala",
        toppings: [TOP("curry_leaves", "Fried Curry Leaves"), TOP("onion", "Crispy Shallots")]
      })
    },
    {
      id: 65, name: "Christmas Duck Mappas", chapter: 7, difficulty: "Chef",
      visual: { shape: "curry_stew", primary: "#d99242", accent: "#2e7d32", batterColor: "#e6a353" },
      stages: savoryPotWorkflow({
        chop: [ING("onion", "Shallots"), ING("tomato", "Tomatoes"), ING("ginger", "Ginger"), ING("curry_leaves", "Curry Leaves")],
        cookTitle: "Braise Duck in Spiced Coconut Milk",
        cookItems: [ING("duck", "Duck Pieces", "drop"), ING("coconut_milk", "Coconut Milk", "pour"), ING("turmeric", "Turmeric", "pour"), ING("cardamom", "Cardamom & Clove", "pour"), ING("oil", "Coconut Oil", "pour")],
        icingLabel: "First-Press Coconut Cream",
        toppings: [TOP("curry_leaves", "Curry Leaves"), TOP("pepper", "Crushed Pepper")]
      })
    },
    {
      id: 66, name: "Kerala Beef Fry & Flaky Parotta", chapter: 7, difficulty: "Master",
      visual: { shape: "roast_meat", primary: "#471c12", accent: "#2e7d32", batterColor: "#471c12" },
      stages: savoryPotWorkflow({
        chop: [ING("onion", "Shallots"), ING("garlic", "Crushed Garlic"), ING("ginger", "Ginger"), ING("curry_leaves", "Curry Leaves")],
        vessel: "pan", cookTitle: "Roast Dark & Peppery Beef",
        cookItems: [ING("beef", "Beef Cubes", "drop"), ING("oil", "Coconut Oil", "pour"), ING("pepper", "Black Pepper", "pour"), ING("garam_masala", "Masala", "pour"), ING("turmeric", "Turmeric", "pour")],
        icingLabel: "Coconut Oil Roast",
        toppings: [TOP("curry_leaves", "Crisp Curry Leaves"), TOP("bread", "Flaky Parotta")]
      })
    },
    {
      id: 67, name: "Kerala Fish Molly", chapter: 7, difficulty: "Medium",
      visual: { shape: "curry_stew", primary: "#f5c451", accent: "#e53935", batterColor: "#fad673" },
      stages: savoryPotWorkflow({
        chop: [ING("onion", "Onions"), ING("tomato", "Tomato Rings"), ING("ginger", "Julienne Ginger"), ING("curry_leaves", "Curry Leaves")],
        cookTitle: "Simmer Golden Coconut Fish Curry",
        cookItems: [ING("fish", "Seer Fish", "drop"), ING("coconut_milk", "Coconut Milk", "pour"), ING("turmeric", "Turmeric", "pour"), ING("lemon", "Vinegar/Lime", "pour"), ING("oil", "Coconut Oil", "pour")],
        icingLabel: "Thick Coconut Milk",
        toppings: [TOP("tomato", "Tomato Rings"), TOP("curry_leaves", "Curry Leaves")]
      })
    },
    {
      id: 68, name: "Festive Palada Payasam", chapter: 7, difficulty: "Medium",
      visual: { shape: "soup", primary: "#f7d6b0", accent: "#c69258", batterColor: "#f7d6b0" },
      stages: savoryPotWorkflow({
        chop: [ING("nuts", "Cashews")],
        cookTitle: "Slow-Simmer Pinkish Milk Kheer",
        cookItems: [ING("milk", "Rich Milk", "pour"), ING("rice", "Ada Rice Flakes", "pour"), ING("sugar", "Sugar", "pour"), ING("ghee", "Ghee", "drop"), ING("cardamom", "Cardamom", "pour")],
        icingLabel: "Ghee Caramel",
        toppings: [TOP("nuts", "Ghee Cashews"), TOP("raisins", "Plump Raisins")]
      })
    },
    {
      id: 69, name: "Sweet Crispy Neyyappam", chapter: 7, difficulty: "Medium",
      visual: { shape: "cookies", primary: "#8f4a1c", accent: "#ffd54f", batterColor: "#9c5624" },
      stages: breakfastDonutWorkflow({
        chop: [ING("nuts", "Coconut Bits")],
        add: [ING("rice", "Rice Flour"), ING("jaggery", "Melted Jaggery", "drop"), ING("cardamom", "Cardamom"), ING("ghee", "Ghee", "drop")],
        batterColor: "#9c5624", fry: true, cookTitle: "Fry in Pure Ghee",
        cookItems: [ING("ghee", "Sizzling Ghee", "drop")], icingLabel: "Jaggery Sheen",
        toppings: [TOP("nuts", "Roasted Coconut"), TOP("cardamom", "Cardamom")]
      })
    },
    {
      id: 70, name: "Kallappam & Kerala Egg Roast", chapter: 7, difficulty: "Medium",
      visual: { shape: "curry_stew", primary: "#b83b24", accent: "#fffdf8", batterColor: "#c4452b" },
      stages: savoryPotWorkflow({
        chop: [ING("onion", "Sliced Onions"), ING("tomato", "Tomatoes"), ING("ginger", "Ginger"), ING("curry_leaves", "Curry Leaves")],
        vessel: "pan", cookTitle: "Simmer Spiced Onion Egg Roast",
        cookItems: [ING("oil", "Coconut Oil", "pour"), ING("egg", "Boiled Eggs", "drop"), ING("chili_powder", "Chili Powder", "pour"), ING("garam_masala", "Masala", "pour"), ING("turmeric", "Turmeric", "pour")],
        icingLabel: "Caramelized Onion Masala",
        toppings: [TOP("curry_leaves", "Curry Leaves"), TOP("bread", "Soft Kallappam")]
      })
    },

    // ==================== CHAPTER 8: COZY SOUPS, SIDES & BAKES (71-80) ====================
    {
      id: 71, name: "Creamy Winter Mushroom Soup", chapter: 8, difficulty: "Easy",
      visual: { shape: "soup", primary: "#c9b39b", accent: "#ffffff", batterColor: "#c9b39b" },
      stages: savoryPotWorkflow({
        chop: [ING("mushroom", "Cremini Mushrooms"), ING("onion", "Onion"), ING("garlic", "Garlic")],
        cookTitle: "Sauté & Simmer Velvety Soup",
        cookItems: [ING("butter", "Butter", "drop"), ING("broth", "Veg Broth", "pour"), ING("cream", "Heavy Cream", "pour"), ING("herbs", "Thyme", "pour")],
        icingLabel: "Cream Swirl",
        toppings: [TOP("herbs", "Thyme"), TOP("bread", "Garlic Croutons")]
      })
    },
    {
      id: 72, name: "Roasted Butternut Squash Soup", chapter: 8, difficulty: "Easy",
      visual: { shape: "soup", primary: "#e67e22", accent: "#fffdf8", batterColor: "#f39c12" },
      stages: savoryPotWorkflow({
        chop: [ING("pumpkin", "Butternut Squash"), ING("carrot", "Carrots"), ING("apple", "Sweet Apple")],
        cookTitle: "Simmer & Blend Golden Soup",
        cookItems: [ING("butter", "Butter", "drop"), ING("broth", "Stock", "pour"), ING("cream", "Cream", "pour"), ING("nutmeg", "Nutmeg", "pour")],
        icingLabel: "Cream Swirl",
        toppings: [TOP("nuts", "Toasted Seeds"), TOP("cream", "Swirl")]
      })
    },
    {
      id: 73, name: "Garlic Herb Mashed Potatoes", chapter: 8, difficulty: "Easy",
      visual: { shape: "soup", primary: "#fff3cc", accent: "#ffe066", batterColor: "#fff3cc" },
      stages: savoryPotWorkflow({
        chop: [ING("potato", "Yukon Potatoes"), ING("garlic", "Garlic"), ING("herbs", "Chives")],
        cookTitle: "Boil & Whip With Butter & Cream",
        cookItems: [ING("butter", "Rich Butter", "drop"), ING("cream", "Warm Cream", "pour"), ING("salt", "Salt", "pour"), ING("pepper", "White Pepper", "pour")],
        icingLabel: "Melted Butter Pool",
        toppings: [TOP("herbs", "Fresh Chives"), TOP("gravy", "Roast Gravy")]
      })
    },
    {
      id: 74, name: "Honey-Glazed Carrots & Parsnips", chapter: 8, difficulty: "Easy",
      visual: { shape: "gratin", primary: "#ef6c00", accent: "#2e7d32", batterColor: "#f59e0b" },
      stages: savoryPotWorkflow({
        chop: [ING("carrot", "Rainbow Carrots"), ING("herbs", "Thyme")],
        vessel: "pan", cookTitle: "Glaze Carrots in Honey Butter",
        cookItems: [ING("butter", "Butter", "drop"), ING("honey", "Honey", "pour"), ING("salt", "Sea Salt", "pour")],
        bakeAfter: true, bakeTitle: "Roast Caramelized", icingLabel: "Honey Butter Sheen",
        toppings: [TOP("herbs", "Fresh Thyme"), TOP("nuts", "Toasted Pecans")]
      })
    },
    {
      id: 75, name: "Festive Pigs in Blankets", chapter: 8, difficulty: "Easy",
      visual: { shape: "roast_meat", primary: "#b85537", accent: "#f3c57a", batterColor: "#d99b52" },
      stages: [
        { type: "roll", title: "Roll Pastry & Bacon Wraps", hint: "Roll flaky strips and wrap each sausage!", cutShapes: false },
        { type: "transfer", title: "Arrange on Roasting Tray", hint: "Place wrapped sausages onto the tray.", target: "baking_tray" },
        { type: "bake", title: "Roast Crisp & Golden", hint: "Roast until bacon & pastry sizzle!", mode: "roast", temp: "200°C", durationMs: 3600 },
        { type: "decorate", title: "Brush Maple Mustard", hint: "Glaze with warm honey & herbs!", icingLabel: "Honey Glaze", icingColor: "#f59e0b", toppings: [TOP("herbs", "Rosemary"), TOP("cranberry", "Cranberry Dip")] },
        { type: "serve", title: "Serve Party Platter", hint: "Plate warm holiday bites!" }
      ]
    },
    {
      id: 76, name: "Baked Holiday Mac & Cheese", chapter: 8, difficulty: "Medium",
      visual: { shape: "gratin", primary: "#f5b025", accent: "#d97706", batterColor: "#fbbf24" },
      stages: savoryPotWorkflow({
        chop: [ING("cheese", "Sharp Cheddar"), ING("garlic", "Garlic")],
        cookTitle: "Boil Pasta & Whisk Cheese Sauce",
        cookItems: [ING("pasta", "Macaroni", "pour"), ING("butter", "Butter", "drop"), ING("flour", "Flour", "pour"), ING("milk", "Milk", "pour"), ING("cheese", "Cheese", "drop")],
        bakeAfter: true, bakeTitle: "Broil Golden Crust", icingLabel: "Melted Cheese",
        toppings: [TOP("bread", "Crispy Breadcrumbs"), TOP("herbs", "Parsley")]
      })
    },
    {
      id: 77, name: "Cheesy Potato Gratin", chapter: 8, difficulty: "Medium",
      visual: { shape: "gratin", primary: "#e8b458", accent: "#fff3d6", batterColor: "#f3cf8a" },
      stages: savoryPotWorkflow({
        chop: [ING("potato", "Thin Potatoes"), ING("garlic", "Garlic"), ING("cheese", "Gruyère")],
        cookTitle: "Warm Garlic Cream Infusion",
        cookItems: [ING("cream", "Heavy Cream", "pour"), ING("butter", "Butter", "drop"), ING("nutmeg", "Nutmeg", "pour"), ING("salt", "Salt", "pour")],
        bakeAfter: true, bakeTitle: "Bake Bubbling Gratin", icingLabel: "Golden Cheese Top",
        toppings: [TOP("cheese", "Extra Cheese"), TOP("herbs", "Thyme")]
      })
    },
    {
      id: 78, name: "Cranberry Sage Stuffing Bake", chapter: 8, difficulty: "Medium",
      visual: { shape: "gratin", primary: "#b87f44", accent: "#c62828", batterColor: "#c99254" },
      stages: savoryPotWorkflow({
        chop: [ING("bread", "Country Bread"), ING("onion", "Onions"), ING("cranberry", "Cranberries"), ING("herbs", "Fresh Sage")],
        cookTitle: "Toss in Butter & Herb Broth",
        cookItems: [ING("butter", "Butter", "drop"), ING("broth", "Chicken Broth", "pour"), ING("egg", "Egg", "crack")],
        bakeAfter: true, bakeTitle: "Bake Crisp on Top", icingLabel: "Herb Butter",
        toppings: [TOP("cranberry", "Cranberries"), TOP("herbs", "Crispy Sage")]
      })
    },
    {
      id: 79, name: "Golden Yorkshire Puddings", chapter: 8, difficulty: "Medium",
      visual: { shape: "cupcake", primary: "#d99242", accent: "#794524", batterColor: "#f5d796" },
      stages: breakfastDonutWorkflow({
        add: [ING("flour", "Flour"), ING("egg", "Eggs", "crack"), ING("milk", "Milk"), ING("salt", "Salt"), ING("oil", "Hot Dripping")],
        batterColor: "#f5d796", icingLabel: "Warm Onion Gravy",
        toppings: [TOP("gravy", "Rich Gravy"), TOP("herbs", "Thyme")]
      })
    },
    {
      id: 80, name: "Festive Shepherd's Pie", chapter: 8, difficulty: "Chef",
      visual: { shape: "gratin", primary: "#f2d288", accent: "#7c3222", batterColor: "#f2d288" },
      stages: savoryPotWorkflow({
        chop: [ING("onion", "Onions"), ING("carrot", "Carrots"), ING("potato", "Potatoes")],
        cookTitle: "Simmer Savory Lamb & Pea Filling",
        cookItems: [ING("lamb", "Minced Lamb", "drop"), ING("peas", "Green Peas", "drop"), ING("tomato", "Tomato Paste", "pour"), ING("broth", "Stock", "pour"), ING("herbs", "Rosemary", "pour")],
        bakeAfter: true, bakeTitle: "Bake Mash Topping Golden", icingLabel: "Piped Mash Crown",
        toppings: [TOP("cheese", "Cheddar Crust"), TOP("herbs", "Parsley")]
      })
    },

    // ==================== CHAPTER 9: GLOBAL CHRISTMAS CLASSICS (81-90) ====================
    {
      id: 81, name: "Italian Panettone", chapter: 9, difficulty: "Chef",
      visual: { shape: "cake", primary: "#d68d43", accent: "#fff3d6", batterColor: "#f4d28b" },
      stages: cakeWorkflow({
        chop: [ING("dried_fruit", "Candied Citrus"), ING("raisins", "Sultanas")],
        add: [ING("flour", "Strong Flour"), ING("yeast", "Yeast"), ING("egg", "Egg Yolks", "crack"), ING("butter", "Butter", "drop"), ING("honey", "Honey"), ING("vanilla", "Vanilla")],
        mixTool: "beater", batterColor: "#f4d28b", icingLabel: "Pearl Sugar Coat",
        toppings: [TOP("powdered_sugar", "Icing Sugar"), TOP("nuts", "Whole Almonds")]
      })
    },
    {
      id: 82, name: "German Christmas Stollen", chapter: 9, difficulty: "Chef",
      visual: { shape: "yule_log", primary: "#c98b49", accent: "#ffffff", batterColor: "#e6c38c" },
      stages: cookieWorkflow({
        chop: [ING("dried_fruit", "Candied Peel"), ING("nuts", "Almonds")],
        add: [ING("flour", "Flour"), ING("yeast", "Yeast"), ING("butter", "Butter", "drop"), ING("milk", "Milk"), ING("cardamom", "Cardamom"), ING("sugar", "Sugar")],
        batterColor: "#e6c38c", icingLabel: "Snow Sugar Blanket",
        toppings: [TOP("powdered_sugar", "Thick Sugar Snow"), TOP("raisins", "Raisins")]
      })
    },
    {
      id: 83, name: "Austrian Sachertorte", chapter: 9, difficulty: "Master",
      visual: { shape: "layer_cake", primary: "#3b1c0e", accent: "#241007", batterColor: "#4a2414" },
      stages: cakeWorkflow({
        chop: [ING("chocolate", "Dark Chocolate")],
        add: [ING("butter", "Butter", "drop"), ING("sugar", "Sugar"), ING("egg", "Eggs", "crack"), ING("flour", "Flour"), ING("jam", "Apricot Jam")],
        mixTool: "beater", batterColor: "#4a2414", icingLabel: "Mirror Choc Glaze",
        toppings: [TOP("chocolate", "Choc Seal"), TOP("whipped_cream", "Schlag Cream")]
      })
    },
    {
      id: 84, name: "French Galette des Rois", chapter: 9, difficulty: "Chef",
      visual: { shape: "pie", primary: "#d99b43", accent: "#f4b400", batterColor: "#f2d68a" },
      stages: piePuddingWorkflow({
        chop: [ING("nuts", "Ground Almonds")],
        add: [ING("butter", "Butter", "drop"), ING("sugar", "Sugar"), ING("egg", "Eggs", "crack"), ING("vanilla", "Vanilla")],
        batterColor: "#f2d68a", rollCrust: true, icingLabel: "Sugar Syrup Glaze",
        toppings: [TOP("powdered_sugar", "Golden Crown"), TOP("nuts", "Almond Flakes")]
      })
    },
    {
      id: 85, name: "Festive Italian Tiramisu", chapter: 9, difficulty: "Medium",
      visual: { shape: "layer_cake", primary: "#f7ebd2", accent: "#5c3317", batterColor: "#fff8eb" },
      stages: [
        { type: "add", title: "Whip Mascarpone Cream", hint: "Add cream cheese, cream, sugar & vanilla to the bowl.", items: [ING("cream_cheese", "Mascarpone"), ING("cream", "Heavy Cream"), ING("sugar", "Sugar"), ING("vanilla", "Vanilla"), ING("coffee", "Espresso")] },
        { type: "mix", title: "Beat Cloud-Light Cream", hint: "Beat until silky peaks form!", tool: "beater", targetColor: "#fff9ed" },
        { type: "transfer", title: "Layer Espresso Ladyfingers", hint: "Layer soaked biscuits and cream in the dish!", target: "pie_dish" },
        { type: "decorate", title: "Dust Cocoa & Choc Curls", hint: "Dust rich cocoa generously over the top!", icingLabel: "Cocoa Veil", icingColor: "#5c3317", toppings: [TOP("cocoa", "Cocoa Powder"), TOP("chocolate", "Shaved Choc")] },
        { type: "serve", title: "Serve Chilled Tiramisu", hint: "Present chilled squares!" }
      ]
    },
    {
      id: 86, name: "Swedish Saffron Buns (Lussekatter)", chapter: 9, difficulty: "Medium",
      visual: { shape: "cookies", primary: "#f2b830", accent: "#5d2a42", batterColor: "#f5c749" },
      stages: cookieWorkflow({
        add: [ING("flour", "Flour"), ING("yeast", "Yeast"), ING("saffron", "Steeped Saffron"), ING("milk", "Warm Milk"), ING("butter", "Butter", "drop"), ING("sugar", "Sugar")],
        batterColor: "#f5c749", icingLabel: "Egg Wash Shine",
        toppings: [TOP("raisins", "Raisin Eyes"), TOP("sugar", "Pearl Sugar")]
      })
    },
    {
      id: 87, name: "Spanish Churros & Hot Choc", chapter: 9, difficulty: "Medium",
      visual: { shape: "yule_log", primary: "#d6903e", accent: "#4e2a17", batterColor: "#f2d29b" },
      stages: breakfastDonutWorkflow({
        add: [ING("flour", "Flour"), ING("butter", "Butter", "drop"), ING("sugar", "Sugar"), ING("egg", "Egg", "crack"), ING("cinnamon", "Cinnamon"), ING("chocolate", "Dipping Choc")],
        batterColor: "#f2d29b", fry: true, cookTitle: "Fry Crisp Ridged Churros",
        cookItems: [ING("oil", "Hot Oil", "pour")], icingLabel: "Thick Chocolate Dip",
        toppings: [TOP("cinnamon", "Cinnamon Sugar"), TOP("chocolate", "Warm Choc Cup")]
      })
    },
    {
      id: 88, name: "Greek Honey Melomakarona", chapter: 9, difficulty: "Medium",
      visual: { shape: "cookies", primary: "#b86b2b", accent: "#f59e0b", batterColor: "#c47935" },
      stages: cookieWorkflow({
        chop: [ING("nuts", "Walnuts")],
        add: [ING("flour", "Flour"), ING("oil", "Olive Oil"), ING("orange", "Orange Juice"), ING("honey", "Wild Honey"), ING("cinnamon", "Cinnamon")],
        batterColor: "#c47935", icingLabel: "Warm Honey Syrup",
        toppings: [TOP("nuts", "Crushed Walnuts"), TOP("honey", "Honey Glaze")]
      })
    },
    {
      id: 89, name: "Polish Christmas Pierogi", chapter: 9, difficulty: "Chef",
      visual: { shape: "cookies", primary: "#f2d89f", accent: "#b87a30", batterColor: "#f2d89f" },
      stages: [
        { type: "chop", title: "Dice Mushroom & Onion Filling", hint: "Chop wild mushrooms and onions finely.", items: [ING("mushroom", "Wild Mushrooms"), ING("onion", "Onions")] },
        { type: "add", title: "Make Pierogi Dough", hint: "Add flour, egg, sour cream & warm water.", items: [ING("flour", "Flour"), ING("egg", "Egg", "crack"), ING("yogurt", "Sour Cream"), ING("salt", "Salt")] },
        { type: "mix", title: "Knead Supple Dough", hint: "Mix into smooth elastic dough.", tool: "spoon", targetColor: "#f3deb0" },
        { type: "roll", title: "Roll & Cut Dumpling Rounds", hint: "Roll thin and stamp circles!", cutShapes: true },
        { type: "cook", title: "Boil & Pan-Crisp in Butter", hint: "Boil dumplings then brown in sizzling butter!", vessel: "pan", needStir: true, items: [ING("butter", "Butter", "drop")] },
        { type: "decorate", title: "Top With Crispy Onions", hint: "Spoon caramelized onions & herbs!", icingLabel: "Melted Butter", icingColor: "#ffe066", toppings: [TOP("herbs", "Dill & Chives"), TOP("onion", "Fried Onions")] },
        { type: "serve", title: "Serve Festive Pierogi", hint: "Serve steaming hot!" }
      ]
    },
    {
      id: 90, name: "Christmas Pavlova Wreath", chapter: 9, difficulty: "Chef",
      visual: { shape: "bundt", primary: "#ffffff", accent: "#e53935", batterColor: "#ffffff" },
      stages: cakeWorkflow({
        chop: [ING("strawberry", "Strawberries"), ING("pomegranate", "Pomegranate")],
        add: [ING("egg", "Egg Whites", "crack"), ING("sugar", "Caster Sugar"), ING("vanilla", "Vanilla"), ING("cream", "Whipping Cream")],
        mixTool: "beater", batterColor: "#ffffff", icingLabel: "Chantilly Cream",
        toppings: [TOP("strawberry", "Berries"), TOP("pomegranate", "Ruby Seeds"), TOP("herbs", "Mint Leaves")]
      })
    },

    // ==================== CHAPTER 10: MOCKTAILS, COCOA & GRAND FEAST (91-100) ====================
    {
      id: 91, name: "Classic Velvet Hot Chocolate", chapter: 10, difficulty: "Easy",
      visual: { shape: "drink_hot", primary: "#4b2414", accent: "#ffffff", batterColor: "#542a18" },
      stages: drinkWorkflow({
        hot: true, chop: [ING("chocolate", "Dark Chocolate")],
        add: [ING("milk", "Whole Milk", "pour"), ING("cocoa", "Rich Cocoa", "pour"), ING("sugar", "Sugar", "pour"), ING("vanilla", "Vanilla", "pour")],
        batterColor: "#542a18", icingLabel: "Whipped Cream Cap",
        toppings: [TOP("marshmallows", "Marshmallows"), TOP("peppermint", "Candy Cane")]
      })
    },
    {
      id: 92, name: "Peppermint Mocha Cocoa", chapter: 10, difficulty: "Easy",
      visual: { shape: "drink_hot", primary: "#3e1e10", accent: "#ffcdd2", batterColor: "#4a2414" },
      stages: drinkWorkflow({
        hot: true, chop: [ING("peppermint", "Peppermint Candy")],
        add: [ING("milk", "Steamed Milk", "pour"), ING("coffee", "Espresso Shot", "pour"), ING("cocoa", "Cocoa", "pour"), ING("chocolate", "Choc Syrup", "drop")],
        batterColor: "#4a2414", icingLabel: "Peppermint Cream",
        toppings: [TOP("whipped_cream", "Whipped Swirl"), TOP("peppermint", "Mint Crumbs")]
      })
    },
    {
      id: 93, name: "Spiced Eggnog Mocktail", chapter: 10, difficulty: "Medium",
      visual: { shape: "drink_cold", primary: "#f6e5b8", accent: "#ffffff", batterColor: "#f7e8be" },
      stages: drinkWorkflow({
        hot: false,
        add: [ING("milk", "Whole Milk"), ING("cream", "Heavy Cream"), ING("sugar", "Sugar"), ING("vanilla", "Vanilla"), ING("nutmeg", "Grated Nutmeg"), ING("cinnamon", "Cinnamon")],
        batterColor: "#f7e8be", icingLabel: "Nutmeg Foam",
        toppings: [TOP("cinnamon", "Cinnamon Stick"), TOP("whipped_cream", "Cream Top")]
      })
    },
    {
      id: 94, name: "Cranberry Ginger Sparkler", chapter: 10, difficulty: "Easy",
      visual: { shape: "drink_cold", primary: "#c62828", accent: "#ffe8e8", batterColor: "#d32f2f" },
      stages: drinkWorkflow({
        hot: false, chop: [ING("ginger", "Fresh Ginger"), ING("lemon", "Lime Wedges")],
        add: [ING("ice", "Crystal Ice", "drop"), ING("cranberry_juice", "Cranberry Juice"), ING("soda", "Ginger Fizz"), ING("honey", "Honey Syrup")],
        batterColor: "#d32f2f", icingLabel: "Sugared Rim",
        toppings: [TOP("cranberry", "Floating Berries"), TOP("herbs", "Rosemary Sprig")]
      })
    },
    {
      id: 95, name: "Warm Mulled Apple Cider", chapter: 10, difficulty: "Easy",
      visual: { shape: "drink_hot", primary: "#c96d1e", accent: "#ffd54f", batterColor: "#d97706" },
      stages: drinkWorkflow({
        hot: true, chop: [ING("apple", "Apple Slices"), ING("orange", "Orange Wheels")],
        add: [ING("apple_juice", "Fresh Cider", "pour"), ING("cinnamon", "Cinnamon", "pour"), ING("cardamom", "Allspice", "pour"), ING("maple_syrup", "Maple", "pour")],
        batterColor: "#d97706", icingLabel: "Cinnamon Rim",
        toppings: [TOP("apple", "Apple Fan"), TOP("orange", "Orange Wheel")]
      })
    },
    {
      id: 96, name: "Pomegranate Rosemary Fizz", chapter: 10, difficulty: "Medium",
      visual: { shape: "drink_cold", primary: "#ad1457", accent: "#f8bbd0", batterColor: "#c2185b" },
      stages: drinkWorkflow({
        hot: false, chop: [ING("pomegranate", "Pomegranate"), ING("lemon", "Lemon")],
        add: [ING("ice", "Ice Cubes", "drop"), ING("cranberry_juice", "Pom Juice"), ING("soda", "Sparkling Water"), ING("sugar", "Simple Syrup")],
        batterColor: "#c2185b", icingLabel: "Ruby Foam",
        toppings: [TOP("pomegranate", "Ruby Arils"), TOP("herbs", "Rosemary")]
      })
    },
    {
      id: 97, name: "Salted Caramel White Cocoa", chapter: 10, difficulty: "Medium",
      visual: { shape: "drink_hot", primary: "#f2dec0", accent: "#c26d1f", batterColor: "#f5e3c6" },
      stages: drinkWorkflow({
        hot: true, chop: [ING("white_chocolate", "White Choc")],
        add: [ING("milk", "Milk", "pour"), ING("caramel", "Salted Caramel", "pour"), ING("salt", "Sea Salt", "pour"), ING("vanilla", "Vanilla", "pour")],
        batterColor: "#f5e3c6", icingLabel: "Caramel Cream",
        toppings: [TOP("caramel", "Caramel Drizzle"), TOP("marshmallows", "Marshmallows")]
      })
    },
    {
      id: 98, name: "Frosted Gingerbread Latte", chapter: 10, difficulty: "Medium",
      visual: { shape: "drink_hot", primary: "#8c562c", accent: "#fffdf8", batterColor: "#9c6234" },
      stages: drinkWorkflow({
        hot: true,
        add: [ING("coffee", "Rich Espresso", "pour"), ING("milk", "Steamed Milk", "pour"), ING("brown_sugar", "Molasses Sugar", "pour"), ING("ginger", "Ginger", "drop"), ING("cinnamon", "Cinnamon", "pour")],
        batterColor: "#9c6234", icingLabel: "Velvet Microfoam",
        toppings: [TOP("whipped_cream", "Whipped Peak"), TOP("sprinkles", "Ginger Dust")]
      })
    },
    {
      id: 99, name: "Grinch Mint Holiday Punch", chapter: 10, difficulty: "Medium",
      visual: { shape: "drink_cold", primary: "#43a047", accent: "#e53935", batterColor: "#66bb6a" },
      stages: drinkWorkflow({
        hot: false, chop: [ING("lemon", "Lime Slices"), ING("cherry", "Cherries")],
        add: [ING("ice", "Ice", "drop"), ING("apple_juice", "White Grape Juice"), ING("soda", "Lemon-Lime Fizz"), ING("sugar", "Mint Syrup")],
        batterColor: "#66bb6a", icingLabel: "Red Sugar Rim",
        toppings: [TOP("cherry", "Red Heart Cherry"), TOP("herbs", "Mint Leaf")]
      })
    },
    {
      id: 100, name: "Grand Christmas Feast Platter", chapter: 10, difficulty: "Master",
      visual: { shape: "roast_poultry", primary: "#c97434", accent: "#ffd54f", batterColor: "#b45309" },
      stages: [
        { type: "chop", title: "Prep Grand Feast Garnishes", hint: "Chop garlic, herbs, cranberries & apples for the ultimate feast!", items: [ING("garlic", "Garlic"), ING("herbs", "Winter Herbs"), ING("apple", "Apples"), ING("cranberry", "Cranberries")] },
        { type: "add", title: "Blend Royal Holiday Glaze", hint: "Combine honey, butter, spices & citrus in the mixing bowl.", items: [ING("butter", "Golden Butter", "drop"), ING("honey", "Wild Honey"), ING("orange", "Citrus Juice"), ING("cinnamon", "Festive Spice"), ING("salt", "Sea Salt")] },
        { type: "mix", title: "Whisk Royal Glaze", hint: "Whisk into a shimmering holiday glaze!", tool: "beater", targetColor: "#d97706" },
        { type: "cook", title: "Sear & Sizzle Feast", hint: "Sear turkey & sides in foaming herb butter!", vessel: "pan", needStir: true, items: [ING("turkey", "Feast Roast", "drop"), ING("carrot", "Baby Carrots", "drop"), ING("potato", "Baby Potatoes", "drop")] },
        { type: "bake", title: "Roast Grand Centerpiece", hint: "Roast in the oven until golden perfection!", mode: "roast", temp: "200°C", durationMs: 4500 },
        { type: "decorate", title: "Crown the Christmas Feast", hint: "Glaze generously and decorate with berries, herbs & stars!", icingLabel: "Royal Cranberry Jus", icingColor: "#c62828", toppings: [TOP("cranberry", "Cranberries"), TOP("herbs", "Rosemary Wreath"), TOP("sprinkles", "Gold Star Sparkle")] },
        { type: "serve", title: "Serve the Grand Christmas Feast!", hint: "Present Level 100 Masterpiece to celebrate Christmas!" }
      ]
    }
  ];

  function getChapter(chapterId) {
    return CHAPTERS.find((c) => c.id === chapterId) || CHAPTERS[0];
  }

  function getRecipe(id) {
    return RECIPES.find((r) => r.id === Number(id)) || RECIPES[0];
  }

  NS.Recipes = {
    CHAPTERS,
    RECIPES,
    getChapter,
    getRecipe
  };
})(window);
