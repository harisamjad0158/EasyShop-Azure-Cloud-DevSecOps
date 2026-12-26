import { configureStore, createSlice, type PayloadAction } from '@reduxjs/toolkit';

import type { CartLine, Product, SessionUser, Totals } from '@/types/product';

const auth = createSlice({
  name: 'auth',
  initialState: { user: null as SessionUser | null },
  reducers: {
    setUser: (state, action: PayloadAction<SessionUser | null>) => {
      state.user = action.payload;
    },
  },
});

export const MAX_QUANTITY = 100;
export const limitFor = (stock: number) => Math.min(stock, MAX_QUANTITY);

const cart = createSlice({
  name: 'cart',
  // `ready` turns true once the saved cart is loaded in the browser.
  initialState: { lines: [] as CartLine[], ready: false, totals: null as Totals | null },
  reducers: {
    setCart: (state, action: PayloadAction<{ lines: CartLine[]; totals?: Totals | null }>) => {
      state.lines = action.payload.lines;
      if (action.payload.totals !== undefined) state.totals = action.payload.totals;
      state.ready = true;
    },
    putLine: (state, action: PayloadAction<CartLine>) => {
      const index = state.lines.findIndex((line) => line.productId === action.payload.productId);
      if (index === -1) state.lines.push(action.payload);
      else state.lines[index] = action.payload;
    },
    dropLine: (state, action: PayloadAction<string>) => {
      state.lines = state.lines.filter((line) => line.productId !== action.payload);
    },
  },
});

const wishlist = createSlice({
  name: 'wishlist',
  initialState: { ids: [] as string[], ready: false },
  reducers: {
    setWishlist: (state, action: PayloadAction<string[]>) => {
      state.ids = action.payload;
      state.ready = true;
    },
  },
});

export const COMPARE_LIMIT = 4;

const compare = createSlice({
  name: 'compare',
  initialState: { items: [] as Pick<Product, 'id' | 'title' | 'images'>[] },
  reducers: {
    setCompare: (state, action: PayloadAction<Pick<Product, 'id' | 'title' | 'images'>[]>) => {
      state.items = action.payload.slice(0, COMPARE_LIMIT);
    },
  },
});

export type Toast = { id: number; text: string; tone: 'success' | 'error' };

const ui = createSlice({
  name: 'ui',
  initialState: { cartOpen: false, quickView: null as Product | null, toast: null as Toast | null },
  reducers: {
    setCartOpen: (state, action: PayloadAction<boolean>) => {
      state.cartOpen = action.payload;
    },
    setQuickView: (state, action: PayloadAction<Product | null>) => {
      state.quickView = action.payload;
    },
    showToast: (state, action: PayloadAction<Omit<Toast, 'id'> | null>) => {
      state.toast = action.payload && { ...action.payload, id: (state.toast?.id ?? 0) + 1 };
    },
  },
});

export const { setUser } = auth.actions;
export const { setCart, putLine, dropLine } = cart.actions;
export const { setWishlist } = wishlist.actions;
export const { setCompare } = compare.actions;
export const { setCartOpen, setQuickView, showToast } = ui.actions;

export const makeStore = (user: SessionUser | null) =>
  configureStore({
    reducer: { auth: auth.reducer, cart: cart.reducer, wishlist: wishlist.reducer, compare: compare.reducer, ui: ui.reducer },
    preloadedState: { auth: { user } },
  });

export type AppStore = ReturnType<typeof makeStore>;
export type RootState = ReturnType<AppStore['getState']>;
export type AppDispatch = AppStore['dispatch'];
