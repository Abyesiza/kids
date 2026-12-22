export const categories = ['Toys', 'Clothing', 'Books', 'Accessories', 'Shoes', 'Baby'];
const artwork = ['play', 'wardrobe', 'reading', 'adventure', 'kicks', 'nursery'];
export const collections = ['All', 'New Arrivals', 'Sale'];
export const statuses = ['pending', 'confirmed', 'dispatched', 'delivered', 'cancelled'] as const;
export const defaults = {
  fee: 10000,
  threshold: 150000,
  email: '',
  phone: '',
  whatsapp: [] as string[],
  categories: categories.map((name, i) => ({ name, image: `/${artwork[i]}.webp` })),
  slides: [
    {
      title: 'Little things.',
      accent: 'Big joy.',
      copy: 'Toys, clothes and everyday essentials for kids who love to explore.',
      image: '/joy.webp',
      filter: 'All',
      action: 'Shop all',
      product: '',
      photo: true,
    },
    {
      title: 'Ready for',
      accent: 'takeoff.',
      copy: 'Bring their imagination to life with toys for little adventurers.',
      image: '/flight.webp',
      filter: 'Toys',
      action: 'Shop toys',
      product: 'flight',
      photo: false,
    },
    {
      title: 'Big hugs.',
      accent: 'Little prices.',
      copy: 'Save on everyday favorites, from cuddly friends to colorful kicks.',
      image: '/bear.webp',
      filter: 'Sale',
      action: 'Shop sale',
      product: 'bear',
      photo: false,
    },
  ],
};
export type Settings = typeof defaults;

type Listing = {
  id: string;
  name: string;
  category: string;
  price: number;
  previous?: number;
  sizes: string[];
  detail: string;
  fresh?: boolean;
};
export const catalog: Listing[] = [
  {
    id: 'bear',
    name: 'Honey Hug Teddy',
    category: 'Toys',
    price: 65000,
    previous: 80000,
    sizes: [],
    detail: 'A soft caramel teddy with a bright red bow for storytime cuddles.',
  },
  {
    id: 'tee',
    name: 'Sunny Smile Tee',
    category: 'Clothing',
    price: 35000,
    sizes: ['2–3Y', '4–5Y', '6–7Y'],
    detail: 'A cheerful yellow crew neck with short sleeves and a little smile.',
    fresh: true,
  },
  {
    id: 'books',
    name: 'Little Sunshine Stories',
    category: 'Books',
    price: 48000,
    sizes: [],
    detail: 'Three illustrated picture books for reading aloud together.',
  },
  {
    id: 'bag',
    name: 'Rainbow Mini Backpack',
    category: 'Accessories',
    price: 75000,
    sizes: [],
    detail: 'A pink day pack with a front pocket and a colorful rainbow patch.',
    fresh: true,
  },
  {
    id: 'shoe',
    name: 'Blue Skippers',
    category: 'Shoes',
    price: 95000,
    previous: 110000,
    sizes: ['EU 25', 'EU 26', 'EU 27', 'EU 28'],
    detail: 'Low-top blue sneakers with white laces and sunshine yellow stripes.',
  },
  {
    id: 'stack',
    name: 'Rainbow Stacker',
    category: 'Baby',
    price: 42000,
    sizes: [],
    detail: 'Four colorful rings and a round topper for stacking and sorting.',
  },
  {
    id: 'blocks',
    name: 'ABC Building Blocks',
    category: 'Toys',
    price: 32000,
    sizes: [],
    detail: 'A colorful starter set of four chunky letter blocks.',
    fresh: true,
  },
  {
    id: 'flight',
    name: 'Captain Cub & Plane',
    category: 'Toys',
    price: 125000,
    sizes: [],
    detail: 'A little bear pilot in a golden toy plane, ready for pretend adventures.',
    fresh: true,
  },
];
export type Product = Listing & { stock: number; image: string; active: boolean; revision: number };
export type Store = { products: Product[]; settings: Settings; revision: number };
export type Line = { id: string; size: string; quantity: number };
export type Order = {
  id: string;
  name: string;
  phone: string;
  address: string;
  total: number;
  status: (typeof statuses)[number];
  createdAt: string;
  items: (Line & { price: number; name?: string })[];
};
export const money = (value: number) => `UGX ${value.toLocaleString('en-US')}`;
export const delivery = (subtotal: number, settings: Settings) =>
  subtotal >= settings.threshold ? 0 : settings.fee;
