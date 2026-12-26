/** The nine departments of the original catalogue, in menu order. */
export type Shop = { slug: string; label: string; icon: string; image: string; blurb: string };

export const SHOPS: Shop[] = [
  { slug: 'gadgets', label: 'Electronics', icon: '/icons/gadgets.png', image: '/gadgetsImages/AamazfitGTR3.png', blurb: 'Phones, laptops, cameras and audio' },
  { slug: 'grocery', label: 'Grocery', icon: '/icons/grocery.png', image: '/groceryImages/apple.png', blurb: 'Fresh food, snacks and household' },
  { slug: 'bakery', label: 'Bakery', icon: '/icons/bakery.png', image: '/bakeryImages/bakery20.png', blurb: 'Bread, cakes, coffee and juice' },
  { slug: 'clothing', label: 'Clothing', icon: '/icons/clothing.png', image: '/clothingImages/blazer1.png', blurb: 'Everyday and smart wear' },
  { slug: 'makeup', label: 'Beauty', icon: '/icons/makeup.png', image: '/makeupImages/makeup4.png', blurb: 'Make-up and personal care' },
  { slug: 'bags', label: 'Bags', icon: '/icons/bag.png', image: '/bagsImages/bag2.png', blurb: 'Handbags, shoulder bags and purses' },
  { slug: 'furniture', label: 'Furniture', icon: '/icons/furniture.png', image: '/furnitureImages/furn1.png', blurb: 'Beds, sofas and tables' },
  { slug: 'books', label: 'Books', icon: '/icons/books.png', image: '/books/book14.png', blurb: 'Comics, fiction and literature' },
  { slug: 'medicine', label: 'Health', icon: '/icons/medicine.png', image: '/medicineImages/medicine1.png', blurb: 'Baby care, first aid and skincare' },
];

export const findShop = (slug: string) => SHOPS.find((shop) => shop.slug === slug);

/** Readable names for category values that are misspelt or cut in the source data. */
const LABELS: Record<string, string> = {
  'air-freshner': 'Air freshener',
  'canned & pc(s)aged foods': 'Canned & packaged foods',
  'feeter-pies': 'Pies',
  'lip-stick': 'Lipstick',
  'coffee-tea': 'Coffee & tea',
  'salt-sugar': 'Salt & sugar',
  'waist-coat': 'Waistcoats',
  console: 'Consoles',
  watches: 'Smart watches',
};

export const categoryLabel = (value: string) => {
  const text = LABELS[value] ?? value.replaceAll('-', ' ');
  return text.charAt(0).toUpperCase() + text.slice(1);
};

/** Colour values of the source data (some misspelt) grouped under one name. */
export const COLORS: { name: string; values: string[]; swatch: string }[] = [
  { name: 'Black', values: ['black'], swatch: '#111827' },
  { name: 'White', values: ['white', 'whtie'], swatch: '#ffffff' },
  { name: 'Gray', values: ['grays'], swatch: '#9ca3af' },
  { name: 'Brown', values: ['browns'], swatch: '#92400e' },
  { name: 'Red', values: ['reds'], swatch: '#dc2626' },
  { name: 'Pink', values: ['pinks'], swatch: '#f472b6' },
  { name: 'Orange', values: ['oranges'], swatch: '#f97316' },
  { name: 'Yellow', values: ['yollows'], swatch: '#facc15' },
  { name: 'Green', values: ['greens'], swatch: '#16a34a' },
  { name: 'Blue', values: ['blues', 'blue'], swatch: '#2563eb' },
  { name: 'Purple', values: ['purples'], swatch: '#9333ea' },
  { name: 'Multicolour', values: ['multi'], swatch: 'conic-gradient(#ef4444,#facc15,#22c55e,#3b82f6,#a855f7,#ef4444)' },
];

export const colorOf = (value: string) =>
  COLORS.find((color) => color.values.includes(value)) ?? { name: categoryLabel(value), values: [value], swatch: '#9ca3af' };

export const shopHref = (shop: string, category?: string) =>
  `/shops/${shop}${category ? `/${encodeURIComponent(category)}` : ''}`;

export const productHref = (id: string) => `/products/${encodeURIComponent(id)}`;
