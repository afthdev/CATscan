import type { CatBreedProfile } from '../types/cat';

export const CAT_BREEDS: CatBreedProfile[] = [
  {
    id: 'british-shorthair',
    name: 'British Shorthair',
    category: 'Purebred',
    clipPrompt:
      'a photo of a British Shorthair cat with a round chubby face, dense plush blue-grey coat, and round copper amber eyes',
    aliases: ['british blue', 'british short hair'],
    origin: 'United Kingdom',
    coatLength: 'Short',
    temperament: ['Easygoing', 'Affectionate', 'Dignified'],
    description:
      'Famous for teddy-bear cheeks and a velvety dense coat, British Shorthairs are calm companions who love lounging nearby.',
    funFact: 'The Cheshire Cat in Alice in Wonderland was inspired by the British Shorthair smile.',
    tone: 'slate',
  },
  {
    id: 'scottish-fold',
    name: 'Scottish Fold',
    category: 'Purebred',
    clipPrompt:
      'a photo of a Scottish Fold cat with small ears folded forward flat on a round owl-like head and big round eyes',
    aliases: ['highland fold', 'scottish straight'],
    origin: 'Scotland',
    coatLength: 'Short',
    temperament: ['Sweet', 'Gentle', 'Playful'],
    description:
      'Instantly recognizable by their adorable forward-folded ears and wide owl-like eyes, Scottish Folds have soft, mellow voices.',
    funFact: 'Every Scottish Fold traces its lineage back to Susie, a white barn cat found in Scotland in 1961.',
    tone: 'lavender',
  },
  {
    id: 'siamese',
    name: 'Siamese',
    category: 'Natural Breed',
    clipPrompt:
      'a photo of a sleek slender Siamese cat with pale cream body, dark seal brown face ears and paws, and vivid blue almond eyes',
    aliases: ['thai cat', 'wichien maat', 'seal point siamese', 'chocolate point siamese'],
    origin: 'Thailand',
    coatLength: 'Short',
    temperament: ['Chatty', 'Social', 'Clever'],
    description:
      'Sleek, athletic, and wonderfully vocal, Siamese cats wear striking dark points on their mask, ears, paws, and tail.',
    funFact: 'Siamese kittens are born completely white and develop their dark points from cooler body temperatures.',
    tone: 'amber',
  },
  {
    id: 'ragdoll',
    name: 'Ragdoll',
    category: 'Purebred',
    clipPrompt:
      'a photo of a large fluffy semi-longhair Ragdoll cat with bright blue eyes, silky coat, and soft colorpoint or bicolor face',
    aliases: ['ragamuffin', 'bicolor ragdoll'],
    origin: 'United States',
    coatLength: 'Long',
    temperament: ['Docile', 'Cuddly', 'Devoted'],
    description:
      'Silky-coated gentle giants with sapphire-blue eyes, Ragdolls are famous for going limp and relaxed when cuddled.',
    funFact: 'Ragdolls reach their full size and coat color slowly, maturing around four years of age.',
    tone: 'lavender',
  },
  {
    id: 'maine-coon',
    name: 'Maine Coon',
    category: 'Natural Breed',
    clipPrompt:
      'a photo of a large shaggy Maine Coon cat with pointed lynx ear tufts, thick lion-like neck ruff, and long bushy tail',
    aliases: ['american longhair'],
    origin: 'United States',
    coatLength: 'Long',
    temperament: ['Friendly', 'Curious', 'Gentle Giant'],
    description:
      'Built for snowy winters with tufted ears, snowshoe paws, and a majestic plumed tail, Maine Coons have dog-like friendliness.',
    funFact: 'Maine Coons chirp and trill far more often than they meow.',
    tone: 'amber',
  },
  {
    id: 'persian',
    name: 'Persian',
    category: 'Purebred',
    clipPrompt:
      'a photo of a very fluffy long-haired Persian cat with a flat pushed-in face, tiny snub nose, and flowing coat',
    aliases: ['persian longhair', 'chinchilla persian', 'doll face persian'],
    origin: 'Iran (Persia)',
    coatLength: 'Long',
    temperament: ['Serene', 'Sweet', 'Regal'],
    description:
      'Draped in a cloud of luxurious long fur with a sweet expressive pansy-like face, Persians adore peaceful, sunny spots.',
    funFact: 'Persians were prized at the very first organized cat show at London’s Crystal Palace in 1871.',
    tone: 'berry',
  },
  {
    id: 'bengal',
    name: 'Bengal',
    category: 'Purebred',
    clipPrompt:
      'a photo of an athletic muscular Bengal cat with wild leopard rosettes and high-contrast golden brown spotted coat',
    aliases: ['marbled bengal', 'snow bengal', 'leopard cat'],
    origin: 'United States',
    coatLength: 'Short',
    temperament: ['Energetic', 'Athletic', 'Inquisitive'],
    description:
      'Sporting a shimmering wild leopard coat with two-toned rosettes, Bengals are agile climbers who often enjoy playing with water.',
    funFact: 'Many Bengals have naturally iridescent "glitter" fur tips that sparkle in sunlight.',
    tone: 'amber',
  },
  {
    id: 'sphynx',
    name: 'Sphynx',
    category: 'Purebred',
    clipPrompt:
      'a photo of a hairless wrinkled Sphynx cat with large bat-like ears, expressive lemon-shaped eyes, and suede skin',
    aliases: ['canadian sphynx', 'donskoy', 'peterbald', 'hairless cat'],
    origin: 'Canada',
    coatLength: 'Hairless',
    temperament: ['Extroverted', 'Warm', 'Playful'],
    description:
      'Warm like a peach to the touch, hairless Sphynx cats make up for no fur with oversized ears, wrinkles, and huge personalities.',
    funFact: 'A Sphynx’s skin shows whatever color or pattern their fur would have been!',
    tone: 'peach',
  },
  {
    id: 'russian-blue',
    name: 'Russian Blue',
    category: 'Natural Breed',
    clipPrompt:
      'a photo of a slender Russian Blue cat with shimmering silver-tipped blue-grey short fur, wedge head, and vivid emerald green eyes',
    aliases: ['archangel cat', 'korat', 'chartreux'],
    origin: 'Russia',
    coatLength: 'Short',
    temperament: ['Reserved', 'Loyal', 'Intelligent'],
    description:
      'Graceful and quiet, Russian Blues wear a double plush silver-blue coat paired with vivid emerald eyes and an upturned smile.',
    funFact: 'Their guard hairs are tipped in translucent silver, creating a metallic shimmer.',
    tone: 'slate',
  },
  {
    id: 'abyssinian',
    name: 'Abyssinian',
    category: 'Natural Breed',
    clipPrompt:
      'a photo of a lithe slender Abyssinian cat with warm ruddy cinnamon ticked coat without stripes and large alert ears',
    aliases: ['aby', 'somali'],
    origin: 'Ethiopia / Egypt',
    coatLength: 'Short',
    temperament: ['Active', 'Curious', 'Agile'],
    description:
      'Resembling miniature cougars from ancient murals, Abyssinians have a warm ticked coat and endless curiosity for high perches.',
    funFact: 'Each individual hair has multiple bands of color — a pattern called agouti ticking.',
    tone: 'peach',
  },
  {
    id: 'norwegian-forest-cat',
    name: 'Norwegian Forest Cat',
    category: 'Natural Breed',
    clipPrompt:
      'a photo of a fluffy Norwegian Forest Cat with a straight triangular nose profile, thick waterproof double coat, and bushy tail',
    aliases: ['wegie', 'norsk skogkatt'],
    origin: 'Norway',
    coatLength: 'Long',
    temperament: ['Adventurous', 'Calm', 'Independent'],
    description:
      'A hardy Nordic climber with a straight Greek-god nose profile and a weather-resistant mane built for Scandinavian forests.',
    funFact: 'Norse mythology tells of giant forest cats pulling the chariot of goddess Freyja.',
    tone: 'sage',
  },
  {
    id: 'birman',
    name: 'Birman',
    category: 'Natural Breed',
    clipPrompt:
      'a photo of a silky long-haired Birman cat with dark face points, deep blue eyes, and four pure white gloved paws',
    aliases: ['sacred cat of burma'],
    origin: 'Myanmar / France',
    coatLength: 'Long',
    temperament: ['Gentle', 'Patient', 'Affectionate'],
    description:
      'Known as the Sacred Cat of Burma, Birmans pair sapphire eyes and colorpoint coats with symmetrical snow-white mittens on all four paws.',
    funFact: 'A Birman’s single-layer silky coat rarely mats because it has no heavy undercoat.',
    tone: 'lavender',
  },
  {
    id: 'exotic-shorthair',
    name: 'Exotic Shorthair',
    category: 'Purebred',
    clipPrompt:
      'a photo of a round-faced Exotic Shorthair cat with a flat Persian-like nose, big round eyes, and thick short plush fur',
    aliases: ['shorthaired persian'],
    origin: 'United States',
    coatLength: 'Short',
    temperament: ['Cozy', 'Quiet', 'Sweet'],
    description:
      'All the sweet teddy-bear charm and flat round face of a Persian wrapped in an easy-care, ultra-plush short coat.',
    funFact: 'Garfield the comic-strip cat is widely modeled after an orange tabby Exotic Shorthair.',
    tone: 'peach',
  },
  {
    id: 'american-shorthair',
    name: 'American Shorthair',
    category: 'Natural Breed',
    clipPrompt:
      'a photo of an American Shorthair cat with bold silver and black classic swirling bullseye tabby markings and a round face',
    aliases: ['silver classic tabby'],
    origin: 'United States',
    coatLength: 'Short',
    temperament: ['Adaptable', 'Good-natured', 'Playful'],
    description:
      'Balanced, sturdy, and famously easygoing, American Shorthairs often showcase striking silver-and-ink swirling classic tabby coats.',
    funFact: 'Ancestors of this breed sailed to North America aboard European ships as skilled mousers.',
    tone: 'slate',
  },
  {
    id: 'siberian',
    name: 'Siberian',
    category: 'Natural Breed',
    clipPrompt:
      'a photo of a barrel-chested fluffy Siberian forest cat with a rounded sweet face and dense triple-layer long coat',
    aliases: ['siberian forest cat', 'neva masquerade'],
    origin: 'Russia',
    coatLength: 'Long',
    temperament: ['Playful', 'Affectionate', 'Agile'],
    description:
      'Powerful jumpers wrapped in a plush triple coat, Siberians combine forest-cat athleticism with warm, people-loving charm.',
    funFact: 'Siberians naturally produce lower levels of the Fel d 1 protein than many other breeds.',
    tone: 'sage',
  },
  {
    id: 'devon-rex',
    name: 'Devon Rex',
    category: 'Purebred',
    clipPrompt:
      'a photo of a pixie-faced Devon Rex cat with huge low-set ears, large oval eyes, and short soft wavy curly fur',
    aliases: ['cornish rex', 'selkirk rex', 'pixie cat'],
    origin: 'United Kingdom',
    coatLength: 'Curly',
    temperament: ['Mischievous', 'Cuddly', 'Perch-loving'],
    description:
      'With oversized pixie ears and rippled suede-soft curls, Devon Rexes love riding on shoulders and burrowing under blankets.',
    funFact: 'Because their coat is so fine and wavy, even their whiskers are short and curled.',
    tone: 'berry',
  },
  {
    id: 'turkish-angora',
    name: 'Turkish Angora',
    category: 'Natural Breed',
    clipPrompt:
      'a photo of a graceful slender white Turkish Angora cat with silky medium-long fur, plumed tail, and blue or odd-colored eyes',
    aliases: ['ankara cat', 'turkish van'],
    origin: 'Turkey',
    coatLength: 'Long',
    temperament: ['Graceful', 'Bright', 'Spirited'],
    description:
      'Ballerina-like and ancient, Turkish Angoras have shimmering silk coats without an undercoat and often sport captivating odd-colored eyes.',
    funFact: 'In Turkey, odd-eyed white Ankara cats are treasured as national cultural icons.',
    tone: 'lavender',
  },
  {
    id: 'himalayan',
    name: 'Himalayan',
    category: 'Purebred',
    clipPrompt:
      'a photo of a fluffy flat-faced Himalayan Persian cat with long pale fur, dark Siamese mask and ears, and bright blue eyes',
    aliases: ['himmie', 'colorpoint persian'],
    origin: 'United States / UK',
    coatLength: 'Long',
    temperament: ['Calm', 'Devoted', 'Gentle'],
    description:
      'Blending the luxurious coat and sweet flat face of a Persian with the dramatic blue eyes and dark points of a Siamese.',
    funFact: 'Named after the Himalayan rabbit, which shares the same dark-pointed color pattern.',
    tone: 'berry',
  },
  {
    id: 'burmese',
    name: 'Burmese',
    category: 'Natural Breed',
    clipPrompt:
      'a photo of a compact muscular Burmese cat with glossy dark sable brown satin short fur and expressive golden eyes',
    aliases: ['sable burmese', 'tonkinese', 'burmilla'],
    origin: 'Myanmar',
    coatLength: 'Short',
    temperament: ['People-oriented', 'Playful', 'Warm'],
    description:
      'Often called "bricks wrapped in silk" for their surprising muscular weight and satin-glossy coats, Burmese adore human company.',
    funFact: 'Burmese stay kitten-like and eager to play fetch well into their senior years.',
    tone: 'amber',
  },
  {
    id: 'savannah',
    name: 'Savannah',
    category: 'Purebred',
    clipPrompt:
      'a photo of a tall long-legged Savannah cat with bold black serval spots, slender neck, and tall upright rounded ears',
    aliases: ['serval hybrid'],
    origin: 'United States',
    coatLength: 'Short',
    temperament: ['Bold', 'Loyal', 'High-jumping'],
    description:
      'Tall, slender, and boldly spotted, Savannahs inherit towering ears and incredible vertical leaps up to eight feet in the air.',
    funFact: 'Many Savannahs happily walk outdoors on a harness and leash.',
    tone: 'amber',
  },
  {
    id: 'japanese-bobtail',
    name: 'Japanese Bobtail',
    category: 'Natural Breed',
    clipPrompt:
      'a photo of a lean Japanese Bobtail cat with white orange and black patches and a short fluffy bunny pom-pom tail',
    aliases: ['mi-ke cat', 'maneki-neko'],
    origin: 'Japan',
    coatLength: 'Short',
    temperament: ['Cheerful', 'Talkative', 'Smart'],
    description:
      'Celebrated across Japan for centuries, this agile cat sports a unique bunny-like pom-pom tail as individual as a fingerprint.',
    funFact: 'Tricolor "Mi-Ke" Japanese Bobtails inspired the iconic beckoning Maneki-Neko lucky cat!',
    tone: 'peach',
  },
  {
    id: 'munchkin',
    name: 'Munchkin',
    category: 'Purebred',
    clipPrompt:
      'a photo of a cute Munchkin cat with noticeably short stubby legs and a normal-sized cat body',
    aliases: ['minuet', 'napoleon cat', 'short-legged cat'],
    origin: 'United States',
    coatLength: 'Short',
    temperament: ['Outgoing', 'Curious', 'Speedy'],
    description:
      'Famous for their low-riding short legs, Munchkins zip around corners effortlessly and often sit upright on their hind legs like meerkats.',
    funFact: 'Munchkins love stashing shiny little treasures in secret hiding spots, earning them the nickname "magpie cats."',
    tone: 'peach',
  },
  {
    id: 'oriental-shorthair',
    name: 'Oriental Shorthair',
    category: 'Purebred',
    clipPrompt:
      'a photo of an Oriental Shorthair cat with a long triangular wedge face, huge wide-flared bat ears, and sleek short coat',
    aliases: ['foreign shorthair', 'havana brown'],
    origin: 'United Kingdom / US',
    coatLength: 'Short',
    temperament: ['Expressive', 'Social', 'Witty'],
    description:
      'A close cousin of the Siamese wearing over 300 coat colors, paired with dramatic flared ears and an unforgettable honk-like voice.',
    funFact: 'Their striking silhouette and expressive honks have made Oriental Shorthairs internet icons.',
    tone: 'sage',
  },
  {
    id: 'orange-tabby',
    name: 'Orange Tabby (Ginger)',
    category: 'World Coat Type',
    clipPrompt:
      'a photo of an orange ginger tabby domestic shorthair cat with warm marmalade stripes and white or orange chest',
    aliases: ['ginger cat', 'marmalade cat', 'red tabby', 'orange domestic shorthair', 'oyen'],
    origin: 'Worldwide',
    coatLength: 'Short',
    temperament: ['Friendly', 'Bold', 'Goofy'],
    description:
      'Beloved around the globe (known fondly as "Oyen" in Southeast Asia!), orange tabbies wear sunny marmalade stripes and big-hearted charm.',
    funFact: 'Because the orange coat gene is on the X chromosome, roughly 80% of orange tabbies are male!',
    tone: 'peach',
  },
  {
    id: 'classic-tabby',
    name: 'Brown / Grey Tabby (Domestic)',
    category: 'World Coat Type',
    clipPrompt:
      'a photo of a brown or grey striped mackerel tabby domestic shorthair cat with an M marking on its forehead',
    aliases: [
      'domestic shorthair',
      'mackerel tabby',
      'striped tabby',
      'tiger cat',
      'moggy',
      'european shorthair',
      'aegean cat',
    ],
    origin: 'Worldwide',
    coatLength: 'Short',
    temperament: ['Clever', 'Street-smart', 'Affectionate'],
    description:
      'Wearing nature’s original wildcat stripes and a signature "M" on the forehead, striped tabbies are agile, affectionate icons on every continent.',
    funFact: 'Every tabby cat has dark eyeliner markings and a natural "M" pattern above their brow.',
    tone: 'sage',
  },
  {
    id: 'tuxedo-cat',
    name: 'Tuxedo Cat (Bicolor)',
    category: 'World Coat Type',
    clipPrompt:
      'a photo of a black and white tuxedo domestic cat with black coat, crisp white chest bib, white whiskers, and white paws',
    aliases: ['bicolor cat', 'black and white cat', 'jellicle cat'],
    origin: 'Worldwide',
    coatLength: 'Short',
    temperament: ['Dapper', 'Spirited', 'Clever'],
    description:
      'Always dressed for a gala with a crisp white bib and little white socks, Tuxedo cats are lively, expressive charmers.',
    funFact: 'A tuxedo cat named Félicette became the first and only cat to travel to space in 1963!',
    tone: 'slate',
  },
  {
    id: 'calico-cat',
    name: 'Calico Cat (Tricolor)',
    category: 'World Coat Type',
    clipPrompt:
      'a photo of a tricolor calico domestic cat with distinct crisp white, bright orange, and black fur patches',
    aliases: ['tricolor cat', 'patched tabby and white'],
    origin: 'Worldwide',
    coatLength: 'Short',
    temperament: ['Spunky', 'Loyal', 'Lucky'],
    description:
      'Painted like living patchwork quilts in crisp white, sunny orange, and ink black, Calicos are cherished worldwide as symbols of good fortune.',
    funFact: 'Nearly 99.9% of calico cats are female due to X-chromosome coat genetics.',
    tone: 'peach',
  },
  {
    id: 'tortoiseshell-cat',
    name: 'Tortoiseshell (Tortie)',
    category: 'World Coat Type',
    clipPrompt:
      'a photo of a mottled black and orange amber tortoiseshell cat with marbled dark mosaic fur and no large white patches',
    aliases: ['tortie', 'dilute tortie'],
    origin: 'Worldwide',
    coatLength: 'Short',
    temperament: ['Sassy', 'Devoted', 'Fierce'],
    description:
      'Swirled in rich espresso, black, and glowing amber, Torties are famous for "tortitude" — a lively, opinionated streak paired with deep loyalty.',
    funFact: 'Celtic folklore holds that a tortoiseshell cat brings extra luck to any home it chooses.',
    tone: 'amber',
  },
  {
    id: 'black-domestic',
    name: 'Black Cat / Bombay',
    category: 'World Coat Type',
    clipPrompt:
      'a photo of a sleek solid jet-black domestic or Bombay cat with glossy dark fur and bright golden or green eyes',
    aliases: ['bombay', 'black domestic shorthair', 'house panther', 'void cat'],
    origin: 'Worldwide',
    coatLength: 'Short',
    temperament: ['Affectionate', 'Sleek', 'Playful'],
    description:
      'Miniature house panthers with glossy midnight coats and glowing copper or emerald eyes, black cats are famously sweet and people-loving.',
    funFact: 'Sailors in Britain and Japan traditionally welcomed black cats aboard ships for safe voyages.',
    tone: 'slate',
  },
  {
    id: 'white-domestic',
    name: 'White Cloud Domestic Cat',
    category: 'World Coat Type',
    clipPrompt:
      'a photo of a pure solid snow-white short-haired domestic cat with pink nose and blue, gold, or green eyes',
    aliases: ['white domestic shorthair', 'solid white cat', 'khao manee'],
    origin: 'Worldwide',
    coatLength: 'Short',
    temperament: ['Serene', 'Affectionate', 'Graceful'],
    description:
      'Snow-white from ears to tail tip with rosy paw pads, solid white cats often dazzle with sapphire, golden, or jewel-toned odd eyes.',
    funFact: 'Thailand’s rare white Khao Manee cat is nicknamed the "Diamond Eye" cat.',
    tone: 'lavender',
  },
  {
    id: 'cow-cat',
    name: 'Cow Cat (Spotted Bicolor)',
    category: 'World Coat Type',
    clipPrompt:
      'a photo of a mostly white domestic shorthair cat with playful black cow-like spots on its back head and tail',
    aliases: ['moo cat', 'harlequin cat', 'magpie bicolor', 'mask and mantle'],
    origin: 'Worldwide',
    coatLength: 'Short',
    temperament: ['Playful', 'Curious', 'Sweet'],
    description:
      'Mostly snowy white splashed with playful ink-black spots, Cow Cats wear one-of-a-kind markings you’ll spot lounging on sunny stoops everywhere.',
    funFact: 'Every Cow Cat’s spots form randomly before birth, making each pattern completely unique.',
    tone: 'sage',
  },
  {
    id: 'domestic-longhair',
    name: 'Domestic Longhair',
    category: 'World Coat Type',
    clipPrompt:
      'a photo of a fluffy long-haired domestic cat with soft flowing fur, feathered ear tufts, and a plumed tail',
    aliases: ['fluffy domestic cat', 'mixed longhair'],
    origin: 'Worldwide',
    coatLength: 'Long',
    temperament: ['Cozy', 'Gentle', 'Affectionate'],
    description:
      'Draped in soft, flowing coats in every color imaginable, Domestic Longhairs bring regal fluffiness and warm purrs to homes around the world.',
    funFact: 'Long fur evolved naturally in cold regions like Russia, Turkey, and Persia before spreading worldwide.',
    tone: 'berry',
  },
];

export const CUTE_CAT_NAMES: string[] = [
  'Mochi',
  'Yuzu',
  'Biscuit',
  'Nori',
  'Miso',
  'Chai',
  'Tofu',
  'Luna',
  'Pudding',
  'Sesame',
  'Matcha',
  'Bean',
  'Socks',
  'Kiki',
  'Bao',
  'Clementine',
  'Pebble',
  'Waffles',
];

export function findBreedProfile(nameOrId: string): CatBreedProfile | undefined {
  const normalized = nameOrId.trim().toLowerCase();
  if (!normalized) return undefined;

  const direct = CAT_BREEDS.find(
    (b) =>
      b.id === normalized ||
      b.name.toLowerCase() === normalized ||
      b.aliases.some((alias) => alias.toLowerCase() === normalized),
  );
  if (direct) return direct;

  return CAT_BREEDS.find(
    (b) =>
      normalized.includes(b.name.toLowerCase()) ||
      b.name.toLowerCase().includes(normalized) ||
      b.aliases.some((alias) => normalized.includes(alias.toLowerCase())),
  );
}
