/** Product as the storefront uses it (plain JSON, safe to pass to the browser). */
export type Product = {
  id: string;
  title: string;
  description: string;
  price: number;
  /** Only set when the original catalogue lists a higher previous price. */
  oldPrice?: number;
  categories: string[];
  images: string[];
  rating: number;
  stock: number;
  shop: string;
  unit?: string;
  colors: string[];
  sizes: string[];
  authors: string[];
};

export type Totals = { subtotal: number; shipping: number; tax: number; total: number };

export type CartLine = {
  productId: string;
  title: string;
  image: string;
  shop: string;
  price: number;
  stock: number;
  quantity: number;
  size?: string;
  color?: string;
};

export type SessionUser = { id: string; name: string; email: string; avatar?: string };
