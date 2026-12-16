import type { CategorySlug, Product } from '../types/store';

const PRODUCT_USAGE_GUIDES: Record<string, string[]> = {
  'mirchi-powder': [
    'Use 1 to 2 tsp per 250 g vegetables, dals, or curries after onions and tomatoes soften.',
    'Stir briefly in warm oil for 10 seconds to bloom rich red colour without scorching.',
    'Ideal for Andhra curries, stir-fries, pickles, and everyday tadka tempering.',
  ],
  'coriander-powder': [
    'Add 1½ to 2 tsp alongside turmeric and chilli powder to thicken and round out gravies.',
    'Lightly dry-roast or sauté in ghee/oil to release its warm citrus-nutty aroma.',
    'Pairs well with sambar, kormas, dry vegetable sabzis, and non-veg curries.',
  ],
  'turmeric-powder': [
    'Add ¼ to ½ tsp per dish during tempering or while boiling lentils and rice.',
    'Use a pinch in marinades with lemon or curd to tenderize vegetables, paneer, or meat.',
    'Suited for daily dals, pulihora/lemon rice, curries, and golden spiced milk.',
  ],
  'coconut-powder': [
    'Stir 2 to 3 tbsp into curries, kurmas, or chutneys during the final 3–4 minutes of simmering.',
    'Dry-toast lightly in a pan for vegetable poriyals, kootu, and festive sweets.',
    'Can be blended with water to prepare smooth fresh-tasting coconut milk or gravy base.',
  ],
  'rasam-powder': [
    'Simmer 1½ to 2 tsp in cooked tamarind-tomato water with mashed toor dal for 5–6 minutes.',
    'Finish with a hot ghee tempering of mustard seeds, cumin, garlic, and fresh curry leaves.',
    'Serve steaming hot with steamed rice and papad, or sip warm as a spiced broth.',
  ],
  'sambar-powder': [
    'Add 2 tbsp per 500 ml lentil-vegetable pot once tamarind extract and vegetables cook tender.',
    'Simmer gently for 6–8 minutes so the roasted spices meld cleanly with toor dal.',
    'Top with crackling mustard, fenugreek, dried chillies, and asafoetida tempering.',
  ],
  'biryani-masala': [
    'Mix 1 to 1½ tbsp per 500 g marinated meat or mixed vegetables before layering rice.',
    'Sprinkle a final pinch over parboiled basmati rice with saffron milk and fried onions before dum.',
    'Also elevates pulao, mutton gravy, and celebratory masala dishes.',
  ],
  'tamarind-leaves-powder': [
    'Serve 1 to 2 tbsp over steaming white rice drizzled generously with warm melted ghee or sesame oil.',
    'Sprinkle as a tangy-spiced side condiment alongside hot idlis, dosas, or curd rice.',
    'Always scoop with a completely dry spoon to keep the roasted spice crisp.',
  ],
  'groundnut-seeds-powder': [
    'Mix 1 to 2 tbsp directly onto hot steamed rice with ghee or gingelly oil for instant palli annam.',
    'Toss 1 tbsp into stir-fried okra, brinjal, or ivy gourd in the final minute for nutty crunch.',
    'Serve on the side with crispy dosas, idlis, and uttapam.',
  ],
  'pappula-talimpu-powder': [
    'Dust 1 to 2 tsp generously over stir-fried beans, cabbage, cluster beans, or roasted brinjal.',
    'Mix 1 tbsp into hot steamed rice with a spoonful of warm ghee for a classic comfort meal.',
    'Adds instant roasted Bengal gram flavour and crisp texture without extra grinding.',
  ],
  'ginger-garlic-paste': [
    'Sauté 1 to 1½ tbsp in hot oil over medium heat for 45–60 seconds until the raw aroma mellows.',
    'Whisk with curd, chilli powder, and turmeric as an instant marinade for grills and biryanis.',
    'Use a clean, dry spoon before sealing and refrigerating immediately after use.',
  ],
  'dosa-batter': [
    'Gently stir the chilled batter and bring your cooking portion to room temperature for 15–20 minutes.',
    'Pour a ladle onto a hot seasoned tawa, spread in thin circular spirals, and drizzle oil or ghee.',
    'Cook 1–2 minutes until crisp and golden brown; serve hot with coconut chutney and sambar.',
  ],
  'idli-batter': [
    'Allow your needed portion to sit at room temperature for 15 minutes and fold gently—do not whisk vigorously.',
    'Spoon into lightly greased idli moulds and steam on high heat for 9–11 minutes until fluffy.',
    'Rest 2 minutes before unmoulding with a wet spoon; serve hot with podi, ghee, and chutney.',
  ],
  'mango-pickle': [
    'Serve 1 to 2 tsp beside hot steamed rice and a generous dollop of melted ghee.',
    'Pairs deliciously with curd rice, parathas, mudda pappu (plain dal), and crispy dosas.',
    'Always use a clean, moisture-free spoon and press contents beneath the oil layer after scooping.',
  ],
  'tomato-pickle': [
    'Toss 1 tbsp directly into steaming white rice with warm ghee or serve as a spread with dosas and idlis.',
    'Works wonderfully as a tangy travel-friendly accompaniment for chapatis, parathas, and curd rice.',
    'Keep lid tightly fastened and scoop only with a completely dry spoon.',
  ],
  'lemon-pickle': [
    'Enjoy alongside classic South Indian curd rice, dal-rice, or stuffed parathas for a bright citrus kick.',
    'A small portion balances rich lentil dishes and adds zest to travel tiffin meals.',
    'Stir lightly with a dry spoon before serving so spices and oil distribute evenly.',
  ],
  'chicken-pickle': [
    'Serve ready-to-eat alongside hot steamed rice drizzled with ghee, or enjoy with chapatis and dosa.',
    'Warm a small portion briefly on low heat if preferred, or enjoy directly at room temperature.',
    'Always scoop with a clean, dry spoon and refrigerate promptly if keeping beyond a few weeks.',
  ],
};

const CATEGORY_DEFAULT_GUIDES: Record<CategorySlug, string[]> = {
  'spice-powders': [
    'Add 1 to 2 tsp per dish during cooking or tempering to build vibrant colour and natural aroma.',
    'Avoid overheating directly in smoking oil to preserve volatile spice oils.',
    'Always use a clean, dry spoon and reseal tightly after each use.',
  ],
  masalas: [
    'Add towards the middle or final simmer of curries, dals, or stir-fries for balanced flavour.',
    'Can also be served over hot steamed rice with melted ghee or beside breakfast tiffins.',
    'Store airtight away from steam and moisture.',
  ],
  'batters-pastes': [
    'Keep chilled between uses and take out only the portion needed for immediate cooking.',
    'Use a clean dry utensil when scooping pastes; fold fermented batters gently before cooking.',
    'Cook freshly on a hot seasoned pan or simmer in curries until aromatic.',
  ],
  pickles: [
    'Serve 1 to 2 tsp with hot steamed rice & ghee, curd rice, dosas, idlis, or parathas.',
    'Always use a completely dry spoon to preserve natural shelf life.',
    'Keep contents dipped beneath the seasoned oil layer and fasten the lid tightly.',
  ],
};

export function getProductUsageGuide(product: Product): string[] {
  return PRODUCT_USAGE_GUIDES[product.slug] ?? CATEGORY_DEFAULT_GUIDES[product.categorySlug];
}
