import type {
  FollowerAccount,
  InstagramProfileInput,
} from "./types";

function daysAgo(days: number): string {
  const base = Date.UTC(2026, 11, 11, 10, 0, 0);
  return new Date(base - days * 86_400_000).toISOString();
}

function buildFollowerSample(config: {
  seedPrefix: string;
  real: number;
  influencers: number;
  mass: number;
  bots: number;
}): FollowerAccount[] {
  const realNames = [
    ["aisha.designs", "Aisha Kapoor", "Interior styling & ceramic mugs"],
    ["marcus_runs", "Marcus Bennett", "Half-marathon prep · Portland"],
    ["sofia.eats", "Sofia Ramirez", "Matcha + weekend farmers markets"],
    ["dev.kulkarni", "Dev Kulkarni", "Product designer & film camera nerd"],
    ["hannah.reads", "Hannah Brooks", "Currently reading sci-fi & memoirs"],
    ["liam_outdoors", "Liam O'Connor", "Trail running & National Parks"],
    ["zoya.journal", "Zoya Ahmed", "Slow mornings & watercolor sketches"],
    ["noah.bakes", "Noah Chen", "Sourdough experiments every Sunday"],
    ["claire.vintage", "Claire Martin", "Thrift finds in Chicago"],
    ["kabir.frames", "Kabir Mehta", "35mm street frames · Mumbai"],
    ["olivia.studio", "Olivia Park", "UX engineer | golden retriever mom"],
    ["mateo.coffee", "Mateo Silva", "Home espresso dial-in notes"],
    ["meera.moves", "Meera Nair", "Pilates & coastal hikes"],
    ["lucas.guitar", "Lucas Meyer", "Indie acoustic riffs & vinyl"],
    ["nina.plants", "Nina Patel", "42 houseplants and counting"],
    ["ethan.cooks", "Ethan Morales", "Weeknight pasta & cast iron"],
    ["tara.crafts", "Tara Joshi", "Tufting rugs & pottery wheel"],
    ["julian.bikes", "Julian Novak", "Gravel cycling · Austin"],
    ["rhea.wander", "Rhea Sharma", "Solo train trips across Europe"],
    ["sam.dailylog", "Sam Cooper", "Building tiny side projects"],
    ["elena.sketch", "Elena Rossi", "Architecture grad student"],
    ["omar.lenses", "Omar Hassan", "Portrait & concert photography"],
    ["chloe.minimal", "Chloe Nguyen", "Capsule wardrobe diary"],
    ["vikram.brew", "Vikram Rao", "Pour-over coffee & tech"],
    ["grace.bakery", "Grace Kim", "Pastry recipes & café maps"],
    ["diego.surf", "Diego Cruz", "Dawn patrol · San Diego"],
    ["ananya.notes", "Ananya Verma", "Journaling & stationery lover"],
    ["benjamin.audio", "Ben Foster", "Synth patches & loft studio"],
  ];

  const influencerPool = [
    ["studio.kiran", "Kiran Studios", "Creative director · 14K community", 14200, 620, 245, false],
    ["elise.editorial", "Elise Laurent", "Fashion editor · Paris", 48900, 810, 512, true],
    ["rohan.gear", "Rohan Deshmukh", "Desk setups & camera reviews", 22400, 490, 184, false],
    ["chef.marco.nyc", "Marco Bellini", "Cookbook author & pasta lab", 91200, 740, 418, true],
    ["tanya.wellness", "Tanya Bose", "Registered dietitian", 8400, 530, 162, false],
    ["kyle.motion", "Kyle Vance", "3D motion designer", 5600, 440, 96, false],
  ] as const;

  const massPool = [
    ["deals_hunter_priya", "Priya S", "Giveaways, shopping & travel inspo", 310, 2890, 44],
    ["inspo_board_daily", "Alex M", "Collecting design & style posts", 190, 3420, 29],
    ["giveaway.lover.kay", "Kayla R", "Entering all brand giveaways!", 240, 4910, 52],
    ["follow_all_trends", "Jordan T", "Food + fashion + fitness fan", 165, 2240, 18],
    ["weekend_shopper_in", "Neha G", "Lifestyle & beauty discoveries", 420, 1980, 61],
    ["social_scroller_99", "Chris W", "Here for reels & memes", 120, 2670, 14],
    ["brand_deals_hub", "Maya D", "Promo codes & unboxing fan", 275, 3810, 33],
    ["trend_watcher_uk", "Leo H", "Following cool creators worldwide", 390, 2110, 47],
  ] as const;

  const botPool = [
    ["user_8849201", "", false, "", 3, 1840, 0],
    ["insta_9921044", "", false, "", 1, 920, 0],
    ["crypto_fx_7741", "FX Signals", false, "DM for promo & make $500 daily crypto signals", 14, 2490, 0],
    ["ak_44918273", "", false, "", 5, 1340, 0],
    ["promo_boost_2901", "Growth Hub", false, "Buy followers & free followers click link below", 22, 3120, 1],
    ["zx_9018472", "", false, "", 2, 780, 0],
    ["follow4follow_8821", "", false, "Follow4follow L4L DM for promo", 9, 1990, 0],
    ["mk_7729103", "", false, "", 0, 1150, 0],
    ["real_user_551920", "", false, "", 6, 1620, 0],
    ["vip_signals_4019", "Trading VIP", false, "Forex trader WhatsApp me for profit", 18, 2280, 0],
    ["qw_1192847", "", false, "", 4, 870, 0],
    ["gh_8391024", "", false, "", 1, 1450, 0],
    ["bot_media_6612", "", false, "", 7, 2050, 0],
    ["free_likes_3381", "Boost", false, "Free followers & likes link in bio", 12, 1790, 0],
    ["nv_5501928", "", false, "", 3, 980, 0],
    ["rt_6719204", "", false, "", 2, 1510, 0],
    ["pl_9081234", "", false, "", 8, 1290, 0],
    ["xy_3948102", "", false, "", 0, 1890, 0],
    ["dm_promo_4429", "Promo Page", false, "DM for promo collab", 16, 2640, 1],
    ["jj_7849102", "", false, "", 4, 1120, 0],
    ["uv_2291840", "", false, "", 2, 1430, 0],
    ["kl_5589103", "", false, "", 5, 1710, 0],
  ] as const;

  const list: FollowerAccount[] = [];

  for (let i = 0; i < config.real; i++) {
    const [u, name, bio] = realNames[i % realNames.length];
    list.push({
      username: i < realNames.length ? u : `${u}_${config.seedPrefix}${i}`,
      fullName: name,
      hasProfilePic: true,
      bio,
      followersCount: 180 + ((i * 73) % 690),
      followingCount: 210 + ((i * 61) % 580),
      postsCount: 22 + ((i * 19) % 140),
      isPrivate: i % 3 === 0,
      isVerified: false,
    });
  }

  for (let i = 0; i < config.influencers; i++) {
    const [u, name, bio, flw, fng, posts, ver] =
      influencerPool[i % influencerPool.length];
    list.push({
      username: u,
      fullName: name,
      hasProfilePic: true,
      bio,
      followersCount: flw,
      followingCount: fng,
      postsCount: posts,
      isPrivate: false,
      isVerified: ver,
    });
  }

  for (let i = 0; i < config.mass; i++) {
    const [u, name, bio, flw, fng, posts] = massPool[i % massPool.length];
    list.push({
      username: i < massPool.length ? u : `${u}_${i}`,
      fullName: name,
      hasProfilePic: true,
      bio,
      followersCount: flw,
      followingCount: fng,
      postsCount: posts,
      isPrivate: false,
      isVerified: false,
    });
  }

  for (let i = 0; i < config.bots; i++) {
    const [u, name, pic, bio, flw, fng, posts] = botPool[i % botPool.length];
    list.push({
      username: i < botPool.length ? u : `${u}${i}`,
      fullName: name,
      hasProfilePic: pic,
      bio,
      followersCount: flw,
      followingCount: fng,
      postsCount: posts,
      isPrivate: false,
      isVerified: false,
    });
  }

  return list;
}

const DEMO_PROFILES_LIST: InstagramProfileInput[] = [
  {
    username: "maya.minimal",
    fullName: "Maya Lin · Slow Living & Home",
    bio: "Warm minimalism, rental-friendly IKEA hacks & calm morning routines. Collabs: maya@example.com",
    avatarColor: "#4F46E5",
    isVerified: false,
    isPrivate: false,
    isBusiness: true,
    category: "Home & Lifestyle",
    externalUrl: "https://example.com/maya-minimal",
    followersCount: 42_800,
    followingCount: 512,
    postsCount: 286,
    dataSource: "demo",
    fetchedAt: daysAgo(0),
    posts: [
      { id: "m1", type: "reel", likesCount: 2340, commentsCount: 84, viewsCount: 29400, timestamp: daysAgo(2), caption: "Turning a blank $120 rental hallway into a warm linen entryway." },
      { id: "m2", type: "carousel", likesCount: 1920, commentsCount: 61, timestamp: daysAgo(5), caption: "5 lighting swaps that instantly soften cool apartment bulbs." },
      { id: "m3", type: "reel", likesCount: 7450, commentsCount: 214, viewsCount: 112000, timestamp: daysAgo(9), caption: "My $45 thrift mirror flip that went way better than expected!" },
      { id: "m4", type: "image", likesCount: 1580, commentsCount: 47, timestamp: daysAgo(13), caption: "Sunday reset with ceramic pour-over and fresh eucalyptus." },
      { id: "m5", type: "reel", likesCount: 2610, commentsCount: 92, viewsCount: 34200, timestamp: daysAgo(16), caption: "Small kitchen pantry organization #ad with @neatjars" , isSponsored: true },
      { id: "m6", type: "carousel", likesCount: 2150, commentsCount: 73, timestamp: daysAgo(20), caption: "Before & after: neutral desk corner for remote work." },
      { id: "m7", type: "reel", likesCount: 1840, commentsCount: 56, viewsCount: 24800, timestamp: daysAgo(24), caption: "3 renter-safe ways to hide router cables forever." },
      { id: "m8", type: "carousel", likesCount: 2040, commentsCount: 68, timestamp: daysAgo(28), caption: "Paint swatches that actually look creamy in north-facing rooms." },
      { id: "m9", type: "reel", likesCount: 2490, commentsCount: 79, viewsCount: 31600, timestamp: daysAgo(32), caption: "10-minute evening kitchen reset routine." },
      { id: "m10", type: "image", likesCount: 1690, commentsCount: 42, timestamp: daysAgo(37), caption: "Weekend thrift haul under $60 total." },
      { id: "m11", type: "reel", likesCount: 2280, commentsCount: 66, viewsCount: 28900, timestamp: daysAgo(41), caption: "How I style linen curtains to make 8ft ceilings look taller." },
      { id: "m12", type: "carousel", likesCount: 1960, commentsCount: 59, timestamp: daysAgo(46), caption: "My capsule living room checklist (save for move-in day)." },
    ],
    followerSample: buildFollowerSample({ seedPrefix: "maya", real: 29, influencers: 3, mass: 3, bots: 5 }),
    commentSample: [
      { id: "mc1", username: "aisha.designs", text: "Where did you get those pleated linen shades? Exact tone I need for my bedroom!" },
      { id: "mc2", username: "sofia.eats", text: "Saving the north-facing paint swatches, warm white always turns gray in my apartment." },
      { id: "mc3", username: "claire.vintage", text: "That $45 mirror frame looks like a $400 boutique piece honestly." },
      { id: "mc4", username: "hannah.reads", text: "Did you use command strips or nail hooks for the hallway frame?" },
      { id: "mc5", username: "noah.bakes", text: "The router cable box hack is genius, ordering one tonight." },
      { id: "mc6", username: "meera.moves", text: "Love how calm your living room feels without looking sterile." },
      { id: "mc7", username: "zoya.journal", text: "Which color temperature bulb do you use? 2700K?" },
      { id: "mc8", username: "deals_hunter_priya", text: "😍😍😍" },
      { id: "mc9", username: "nina.plants", text: "Can you link the ceramic vase on the second shelf please?" },
      { id: "mc10", username: "user_8849201", text: "Nice!" },
    ],
  },
  {
    username: "luxestyle.daily",
    fullName: "LuxeStyle Daily | Fashion & Watches",
    bio: "Curated luxury street style, watches & supercars. DM for paid promos & shoutouts 📩",
    avatarColor: "#E11D48",
    isVerified: false,
    isPrivate: false,
    isBusiness: true,
    category: "Fashion & Luxury",
    followersCount: 312_000,
    followingCount: 4_820,
    postsCount: 94,
    dataSource: "demo",
    fetchedAt: daysAgo(0),
    posts: [
      { id: "l1", type: "image", likesCount: 980, commentsCount: 3, timestamp: daysAgo(3), caption: "Weekend timepiece rotation. Rate 1-10." },
      { id: "l2", type: "reel", likesCount: 1015, commentsCount: 2, viewsCount: 2480, timestamp: daysAgo(7), caption: "Monaco summer energy ✨ #ad", isSponsored: true },
      { id: "l3", type: "image", likesCount: 960, commentsCount: 4, timestamp: daysAgo(11), caption: "All-black evening tailoring." },
      { id: "l4", type: "carousel", likesCount: 995, commentsCount: 2, timestamp: daysAgo(15), caption: "Top 5 minimalist leather bags for 2026 #sponsored", isSponsored: true },
      { id: "l5", type: "reel", likesCount: 940, commentsCount: 3, viewsCount: 2210, timestamp: daysAgo(20), caption: "POV: checking into Lake Como." },
      { id: "l6", type: "image", likesCount: 1005, commentsCount: 1, timestamp: daysAgo(25), caption: "Quiet luxury essentials #ad", isSponsored: true },
      { id: "l7", type: "image", likesCount: 970, commentsCount: 2, timestamp: daysAgo(30), caption: "Streetwear meets tailoring." },
      { id: "l8", type: "reel", likesCount: 990, commentsCount: 3, viewsCount: 2390, timestamp: daysAgo(36), caption: "Night drive through Milan." },
      { id: "l9", type: "carousel", likesCount: 955, commentsCount: 2, timestamp: daysAgo(41), caption: "Gold vs steel bracelet — which one?" },
      { id: "l10", type: "image", likesCount: 1020, commentsCount: 4, timestamp: daysAgo(47), caption: "Sunday espresso & chronograph." },
    ],
    followerSample: buildFollowerSample({ seedPrefix: "luxe", real: 11, influencers: 1, mass: 6, bots: 22 }),
    commentSample: [
      { id: "lc1", username: "promo_boost_2901", text: "DM us to promote this on our 500k page!" },
      { id: "lc2", username: "user_8849201", text: "🔥🔥🔥" },
      { id: "lc3", username: "crypto_fx_7741", text: "Awesome" },
      { id: "lc4", username: "ak_44918273", text: "Nice!" },
      { id: "lc5", username: "follow4follow_8821", text: "Check my bio for free followers!!" },
      { id: "lc6", username: "user_8849201", text: "Great" },
      { id: "lc7", username: "vip_signals_4019", text: "Invest in crypto & earn $500 daily DM me" },
      { id: "lc8", username: "deals_hunter_priya", text: "😍😍" },
      { id: "lc9", username: "lux_fan_sam", text: "What model watch is slide 2?" },
      { id: "lc10", username: "insta_9921044", text: "Amazing!" },
    ],
  },
  {
    username: "arjun.techbuilds",
    fullName: "Arjun Mehta · Desk Setups & AI Gear",
    bio: "Honest hardware reviews, clean desk builds & productivity workflows. Business: arjun@example.com",
    avatarColor: "#0D9488",
    isVerified: true,
    isPrivate: false,
    isBusiness: true,
    category: "Tech & Gadgets",
    externalUrl: "https://example.com/arjun-tech",
    followersCount: 184_500,
    followingCount: 340,
    postsCount: 412,
    dataSource: "demo",
    fetchedAt: daysAgo(0),
    posts: [
      { id: "a1", type: "reel", likesCount: 7420, commentsCount: 198, viewsCount: 94200, timestamp: daysAgo(1), caption: "I tested 6 wireless mechanical keyboards under $100 so you don't have to." },
      { id: "a2", type: "reel", likesCount: 5890, commentsCount: 145, viewsCount: 71800, timestamp: daysAgo(4), caption: "My single-cable Mac + PC desk switch setup." },
      { id: "a3", type: "carousel", likesCount: 4820, commentsCount: 112, timestamp: daysAgo(8), caption: "OLED vs Mini-LED monitors after 1 year of coding daily." },
      { id: "a4", type: "reel", likesCount: 21400, commentsCount: 640, viewsCount: 382000, timestamp: daysAgo(12), caption: "3 free macOS utilities I install on day one." },
      { id: "a5", type: "reel", likesCount: 6410, commentsCount: 164, viewsCount: 83500, timestamp: daysAgo(15), caption: "Monitor lightbar comparison #ad with @lumidesk", isSponsored: true },
      { id: "a6", type: "carousel", likesCount: 5190, commentsCount: 131, timestamp: daysAgo(19), caption: "Cable management under-tray teardown." },
      { id: "a7", type: "reel", likesCount: 8120, commentsCount: 224, viewsCount: 116000, timestamp: daysAgo(23), caption: "Is a $40 USB mic actually better than AirPods for Zoom?" },
      { id: "a8", type: "image", likesCount: 4120, commentsCount: 88, timestamp: daysAgo(27), caption: "Rainy Bangalore evening desk glow." },
      { id: "a9", type: "reel", likesCount: 6780, commentsCount: 176, viewsCount: 88400, timestamp: daysAgo(31), caption: "Best budget thunderbolt docks ranked." },
      { id: "a10", type: "carousel", likesCount: 5640, commentsCount: 149, timestamp: daysAgo(36), caption: "How I back up 12TB of video footage automatically." },
      { id: "a11", type: "reel", likesCount: 7190, commentsCount: 189, viewsCount: 96300, timestamp: daysAgo(40), caption: "Why I ditched my dual-monitor arm for a 38-inch ultrawide." },
      { id: "a12", type: "reel", likesCount: 6150, commentsCount: 158, viewsCount: 79400, timestamp: daysAgo(45), caption: "Testing local LLMs on a 16GB laptop." },
    ],
    followerSample: buildFollowerSample({ seedPrefix: "arjun", real: 27, influencers: 4, mass: 3, bots: 6 }),
    commentSample: [
      { id: "ac1", username: "dev.kulkarni", text: "Does that KVM switch handle 4K 120Hz without flickering on Mac?" },
      { id: "ac2", username: "vikram.brew", text: "Moved to a 38-inch ultrawide last month and zero regrets for VS Code." },
      { id: "ac3", username: "rohan.gear", text: "Cleanest cable tray layout I've seen, what Velcro ties are those?" },
      { id: "ac4", username: "sam.dailylog", text: "Which keycap profile is on board #3?" },
      { id: "ac5", username: "olivia.studio", text: "OLED text fringing was my main worry, super helpful 1-year update." },
      { id: "ac6", username: "benjamin.audio", text: "Dynamic USB mic + boom arm beats every wireless headset easily." },
      { id: "ac7", username: "kabir.frames", text: "What desk lamp warmth setting do you shoot reels at?" },
      { id: "ac8", username: "social_scroller_99", text: "🔥" },
      { id: "ac9", username: "lucas.guitar", text: "Could you test a Linux-friendly Thunderbolt dock next?" },
      { id: "ac10", username: "omar.lenses", text: "The 12TB NAS breakdown saved me hours of research, thank you!" },
    ],
  },
  {
    username: "chef.nina.bakes",
    fullName: "Nina Morales · Small-Batch Pastry",
    bio: "Foolproof 30-min desserts, laminated dough & baking science. New recipe every Tuesday & Friday!",
    avatarColor: "#EA580C",
    isVerified: false,
    isPrivate: false,
    isBusiness: true,
    category: "Food & Baking",
    externalUrl: "https://example.com/nina-bakes",
    followersCount: 7_420,
    followingCount: 410,
    postsCount: 148,
    dataSource: "demo",
    fetchedAt: daysAgo(0),
    posts: [
      { id: "n1", type: "reel", likesCount: 640, commentsCount: 42, viewsCount: 8400, timestamp: daysAgo(2), caption: "Brown-butter miso chocolate chip cookies (crisp edge, gooey center)." },
      { id: "n2", type: "carousel", likesCount: 515, commentsCount: 31, timestamp: daysAgo(5), caption: "Why your cheesecake cracks + my water-bath shortcut." },
      { id: "n3", type: "reel", likesCount: 710, commentsCount: 49, viewsCount: 9800, timestamp: daysAgo(8), caption: "1-bowl cardamom banana bread." },
      { id: "n4", type: "image", likesCount: 480, commentsCount: 28, timestamp: daysAgo(12), caption: "Fresh pistachio croissants straight out of the home oven." },
      { id: "n5", type: "reel", likesCount: 590, commentsCount: 38, viewsCount: 7600, timestamp: daysAgo(16), caption: "How to bloom cocoa powder properly." },
      { id: "n6", type: "carousel", likesCount: 550, commentsCount: 35, timestamp: daysAgo(19), caption: "My 4-ingredient espresso tiramisu cup recipe." },
      { id: "n7", type: "reel", likesCount: 685, commentsCount: 46, viewsCount: 9100, timestamp: daysAgo(23), caption: "Testing European vs American butter in pie crust." },
      { id: "n8", type: "reel", likesCount: 560, commentsCount: 33, viewsCount: 7200, timestamp: daysAgo(27), caption: "Lemon olive oil cake that stays moist for 4 days." },
      { id: "n9", type: "image", likesCount: 495, commentsCount: 29, timestamp: daysAgo(32), caption: "Saturday bake box prep!" },
      { id: "n10", type: "reel", likesCount: 620, commentsCount: 41, viewsCount: 8100, timestamp: daysAgo(36), caption: "Caramelizing white chocolate at home." },
    ],
    followerSample: buildFollowerSample({ seedPrefix: "nina", real: 31, influencers: 3, mass: 3, bots: 3 }),
    commentSample: [
      { id: "nc1", username: "noah.bakes", text: "Made the brown butter miso cookies last night — my roommates finished the tray in 15 mins!" },
      { id: "nc2", username: "grace.bakery", text: "Blooming cocoa in hot coffee changed my chocolate cake game forever." },
      { id: "nc3", username: "sofia.eats", text: "Can I substitute almond flour 1:1 in the cardamom banana bread?" },
      { id: "nc4", username: "ethan.cooks", text: "The European butter flakiness difference on slide 4 is unreal." },
      { id: "nc5", username: "tara.crafts", text: "Thank you for always writing gram weights in the caption!" },
      { id: "nc6", username: "meera.moves", text: "Trying the espresso tiramisu cups for dinner guests tomorrow." },
      { id: "nc7", username: "ananya.notes", text: "How long do you chill the cookie dough before scooping?" },
      { id: "nc8", username: "mateo.coffee", text: "Pistachio croissant crumb shot is textbook perfection." },
    ],
  },
  {
    username: "fitwithrohan",
    fullName: "Rohan Verma · Hybrid Fitness",
    bio: "Strength & hypertrophy coaching | Online transformation spots open 👇 | Ambassador @powerfuel",
    avatarColor: "#7C3AED",
    isVerified: false,
    isPrivate: false,
    isBusiness: true,
    category: "Fitness & Coaching",
    followersCount: 640_000,
    followingCount: 2_380,
    postsCount: 214,
    dataSource: "demo",
    fetchedAt: daysAgo(0),
    posts: [
      { id: "f1", type: "reel", likesCount: 6820, commentsCount: 312, viewsCount: 62000, timestamp: daysAgo(2), caption: "5-minute core finisher you can do anywhere #ad", isSponsored: true },
      { id: "f2", type: "image", likesCount: 5410, commentsCount: 285, timestamp: daysAgo(6), caption: "Comment 'PLAN' for my 6-week cut guide." },
      { id: "f3", type: "reel", likesCount: 7190, commentsCount: 340, viewsCount: 68400, timestamp: daysAgo(10), caption: "High-protein 600 cal lunch prep." },
      { id: "f4", type: "carousel", likesCount: 5980, commentsCount: 260, timestamp: daysAgo(14), caption: "3 bench press mistakes killing your chest growth #sponsored", isSponsored: true },
      { id: "f5", type: "reel", likesCount: 6490, commentsCount: 298, viewsCount: 59100, timestamp: daysAgo(19), caption: "Morning supplements stack #ad", isSponsored: true },
      { id: "f6", type: "image", likesCount: 5120, commentsCount: 242, timestamp: daysAgo(23), caption: "Consistency beats intensity every single week." },
      { id: "f7", type: "reel", likesCount: 6890, commentsCount: 325, viewsCount: 64900, timestamp: daysAgo(28), caption: "Pull day full workout breakdown." },
      { id: "f8", type: "carousel", likesCount: 5760, commentsCount: 274, timestamp: daysAgo(33), caption: "Protein myths debunked." },
      { id: "f9", type: "reel", likesCount: 7340, commentsCount: 356, viewsCount: 72100, timestamp: daysAgo(38), caption: "Why 10K steps works better than HIIT for fat loss." },
      { id: "f10", type: "image", likesCount: 5620, commentsCount: 251, timestamp: daysAgo(44), caption: "Sunday recovery walk." },
    ],
    followerSample: buildFollowerSample({ seedPrefix: "rohan", real: 17, influencers: 2, mass: 8, bots: 13 }),
    commentSample: [
      { id: "fc1", username: "fit_pod_alex", text: "🔥🔥🔥" },
      { id: "fc2", username: "gains_club_sam", text: "Awesome!" },
      { id: "fc3", username: "fit_pod_alex", text: "Great post!!" },
      { id: "fc4", username: "marcus_runs", text: "Switched to 10k steps + lifting 4x/week and my recovery feels way better." },
      { id: "fc5", username: "deals_hunter_priya", text: "💪💪" },
      { id: "fc6", username: "gains_club_sam", text: "So good!" },
      { id: "fc7", username: "promo_boost_2901", text: "DM us for fitness collab!" },
      { id: "fc8", username: "julian.bikes", text: "What incline angle do you prefer for upper chest?" },
      { id: "fc9", username: "user_8849201", text: "Nice" },
      { id: "fc10", username: "trend_watcher_uk", text: "Goals 🔥" },
    ],
  },
  {
    username: "elena.worldtour",
    fullName: "Elena Rossi · Visual Storytelling & Travel",
    bio: "68 countries photographed · Sony Artisan · Print shop & presets below ↓",
    avatarColor: "#2563EB",
    isVerified: true,
    isPrivate: false,
    isBusiness: true,
    category: "Travel & Photography",
    externalUrl: "https://example.com/elena-rossi",
    followersCount: 2_420_000,
    followingCount: 685,
    postsCount: 1_140,
    dataSource: "demo",
    fetchedAt: daysAgo(0),
    posts: [
      { id: "e1", type: "reel", likesCount: 52400, commentsCount: 618, viewsCount: 492000, timestamp: daysAgo(2), caption: "Golden hour over the Dolomites after a 4AM hike." },
      { id: "e2", type: "carousel", likesCount: 44800, commentsCount: 492, timestamp: daysAgo(6), caption: "10 frames from Kyoto in late autumn (shot on 35mm f/1.4)." },
      { id: "e3", type: "reel", likesCount: 38900, commentsCount: 412, viewsCount: 368000, timestamp: daysAgo(10), caption: "How I pack camera gear for 3 weeks carry-on only #ad", isSponsored: true },
      { id: "e4", type: "carousel", likesCount: 49100, commentsCount: 534, timestamp: daysAgo(15), caption: "Hidden cliffside villages of Madeira." },
      { id: "e5", type: "reel", likesCount: 146000, commentsCount: 1920, viewsCount: 1850000, timestamp: daysAgo(20), caption: "Watching the northern lights explode over Lofoten." },
      { id: "e6", type: "image", likesCount: 34200, commentsCount: 365, timestamp: daysAgo(25), caption: "Blue hour reflections in Venice." },
      { id: "e7", type: "reel", likesCount: 46700, commentsCount: 518, viewsCount: 441000, timestamp: daysAgo(30), caption: "My color grading workflow in 45 seconds." },
      { id: "e8", type: "carousel", likesCount: 41500, commentsCount: 460, timestamp: daysAgo(35), caption: "Train ride across the Swiss Alps in winter." },
      { id: "e9", type: "reel", likesCount: 55100, commentsCount: 640, viewsCount: 518000, timestamp: daysAgo(41), caption: "Sunrise hot air balloons over Cappadocia." },
      { id: "e10", type: "carousel", likesCount: 43200, commentsCount: 485, timestamp: daysAgo(47), caption: "Patagonia itinerary + best photo viewpoints." },
    ],
    followerSample: buildFollowerSample({ seedPrefix: "elena", real: 23, influencers: 4, mass: 3, bots: 10 }),
    commentSample: [
      { id: "ec1", username: "kabir.frames", text: "Slide 3 in Kyoto with the lantern reflection is museum-worthy." },
      { id: "ec2", username: "rhea.wander", text: "Bookmarking Madeira for April — did you rent a car or use buses?" },
      { id: "ec3", username: "omar.lenses", text: "What shutter speed did you shoot the Lofoten aurora reel at?" },
      { id: "ec4", username: "liam_outdoors", text: "The 4AM Dolomites ridge trail is brutal in the dark but worth every step!" },
      { id: "ec5", username: "elena.sketch", text: "The warm shadows in your Venice blue hour frame are unreal." },
      { id: "ec6", username: "diego.surf", text: "Which carry-on backpack fits two bodies + 70-200mm safely?" },
      { id: "ec7", username: "deals_hunter_priya", text: "😍😍😍" },
      { id: "ec8", username: "user_8849201", text: "Nice!" },
      { id: "ec9", username: "zoya.journal", text: "Are prints of the Swiss train photo going up on your shop?" },
      { id: "ec10", username: "claire.vintage", text: "Your Patagonia map breakdown helped us plan our November trip!" },
    ],
  },
];

export const DEMO_PROFILES_BY_HANDLE = new Map<string, InstagramProfileInput>(
  DEMO_PROFILES_LIST.map((p) => [p.username.toLowerCase(), p])
);

export const DEMO_PROFILE_SUMMARIES = DEMO_PROFILES_LIST.map((p) => ({
  username: p.username,
  fullName: p.fullName,
  category: p.category ?? "Creator",
  followersCount: p.followersCount,
  avatarColor: p.avatarColor ?? "#4F46E5",
  isVerified: p.isVerified,
  hint:
    p.username === "luxestyle.daily"
      ? "High-Risk Bot Example"
      : p.username === "fitwithrohan"
        ? "Caution / Pod Example"
        : p.username === "elena.worldtour"
          ? "Mega Creator (2.4M)"
          : p.username === "chef.nina.bakes"
            ? "Nano Creator (7.4K)"
            : p.username === "arjun.techbuilds"
              ? "Mid-Tier Tech (184K)"
              : "Healthy Micro (42.8K)",
}));
