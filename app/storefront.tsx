'use client';

import Image from 'next/image';
import { useRef, useState, type FormEvent } from 'react';
import useSWR from 'swr';
import {
  ArrowRight,
  ArrowUpRight,
  ChevronDown,
  Heart,
  Menu,
  Minus,
  Plus,
  Search,
  ShoppingBag,
  UserRound,
  MessageCircle,
  X,
} from 'lucide-react';
import Link from 'next/link';
import { collections, delivery, money, type Line, type Product, type Store } from '@/lib/catalog.mts';
import { authHeaders } from '@/lib/browser';
import Hero from './hero';

type Basket = { items: Line[]; saved: string[] };
type Panel = 'Bag' | 'Wishlist' | 'Checkout' | 'Order received' | 'Search' | 'Shop' | 'Details';
const empty: Basket = { items: [], saved: [] };
const chatLink = (number: string, reference?: string) =>
  `https://wa.me/${number.slice(1)}?text=${encodeURIComponent(reference ? `Hello Kidsnami, please confirm my order ${reference}.` : 'Hello Kidsnami, I have a question about the store.')}`;

function readBasket(key: string): Basket {
  const value = JSON.parse(localStorage.getItem(key) ?? JSON.stringify(empty));
  if (
    !Array.isArray(value?.saved) ||
    !value.saved.every((id: unknown) => typeof id === 'string') ||
    !Array.isArray(value.items) ||
    !value.items.every(
      (line: Line) =>
        typeof line?.id === 'string' &&
        typeof line.size === 'string' &&
        Number.isInteger(line.quantity) &&
        line.quantity > 0 &&
        line.quantity <= 20
    )
  ) {
    throw new Error('Invalid saved bag');
  }
  return value;
}

async function fetchProducts(url: string): Promise<Store> {
  const result = await fetch(url);
  if (!result.ok) throw new Error('Products unavailable');
  return result.json();
}

function Logo() {
  return (
    <a href="#" className="logo" aria-label="Kidsnami home">
      <svg viewBox="0 0 40 40" aria-hidden>
        {[0, 45, 90, 135].map((angle) => (
          <rect
            key={angle}
            x="15"
            width="10"
            height="40"
            rx="5"
            fill="#ff592d"
            transform={`rotate(${angle} 20 20)`}
          />
        ))}
      </svg>
      kidsnami
    </a>
  );
}

function Picture({ product }: { product: Product }) {
  return (
    <span className="picture">
      <Image unoptimized src={product.image} alt="" width={340} height={340} />
    </span>
  );
}

export default function Storefront({ initial }: { initial: Store }) {
  const { data, error, isLoading, mutate } = useSWR('/api/products', fetchProducts, {
    fallbackData: initial,
    revalidateOnMount: false,
  });
  const { products, settings } = data;
  const categories = settings.categories.map((c) => c.name);
  const {
    data: basket = empty,
    mutate: update,
    error: storageError,
  } = useSWR<Basket>('kidsnami-v1', readBasket, { revalidateOnFocus: false, shouldRetryOnError: false });
  const [storageWarning, warn] = useState(false);
  const [filter, setFilter] = useState('All');
  const [sort, setSort] = useState('Featured');
  const [query, setQuery] = useState('');
  const [panel, setPanel] = useState<Panel>('Shop');
  const [chosen, choose] = useState('');
  const [size, setSize] = useState('');
  const [message, notify] = useState('');
  const [saving, setSaving] = useState(false);
  const [receipt, setReceipt] = useState('');
  const requestId = useRef('');
  const dialog = useRef<HTMLDialogElement>(null);
  const search = useRef<HTMLInputElement>(null);
  const selected = products.find((p) => p.id === chosen);
  const count = basket.items.reduce((sum, line) => sum + line.quantity, 0);
  const used = (id: string) =>
    basket.items.reduce((sum, line) => sum + (line.id === id ? line.quantity : 0), 0);
  const lines = basket.items.map((line) => ({ ...line, product: products.find((p) => p.id === line.id) }));
  const subtotal = lines.reduce((sum, line) => sum + (line.product?.price ?? 0) * line.quantity, 0);
  const fee = delivery(subtotal, settings);
  const total = subtotal + fee;
  const unavailable = lines.some(
    ({ id, size, product }) =>
      !product || used(id) > product.stock || (product.sizes.length ? !product.sizes.includes(size) : !!size)
  );
  const visible = products.filter(
    (p) =>
      filter === 'All' ||
      p.category === filter ||
      (filter === 'Sale' && p.previous && p.previous > p.price) ||
      (filter === 'New Arrivals' && p.fresh)
  );
  if (sort !== 'Featured')
    visible.sort((a, b) => (sort === 'Lowest price' ? a.price - b.price : b.price - a.price));

  function open(next: Panel) {
    notify('');
    setPanel(next);
    dialog.current?.showModal();
    dialog.current?.scrollTo(0, 0);
    if (next === 'Search') {
      setQuery('');
      requestAnimationFrame(() => search.current?.focus());
    }
  }
  function shop(next: string) {
    document.querySelector('dialog')?.close();
    setFilter(next);
    document.getElementById('catalog')?.scrollIntoView();
  }
  function details(product: Product) {
    choose(product.id);
    setSize(product.sizes[0] ?? '');
    open('Details');
  }
  function persist(next: Basket) {
    void update(next, false);
    try {
      localStorage.setItem('kidsnami-v1', JSON.stringify(next));
    } catch {
      warn(true);
    }
  }
  function change(id: string, variant: string, delta: number) {
    requestId.current = '';
    const items = [...basket.items];
    const index = items.findIndex((line) => line.id === id && line.size === variant);
    items[index < 0 ? items.length : index] = {
      id,
      size: variant,
      quantity: (items[index]?.quantity ?? 0) + delta,
    };
    persist({ ...basket, items: items.filter((line) => line.quantity > 0) });
  }
  function like(p: Product) {
    const active = basket.saved.includes(p.id);
    return (
      <button
        className="like"
        aria-label={`Save ${p.name}`}
        aria-pressed={active}
        onClick={() =>
          persist({
            ...basket,
            saved: active ? basket.saved.filter((id) => id !== p.id) : [...basket.saved, p.id],
          })
        }>
        <Heart size={19} fill={active ? 'currentColor' : 'none'} />
      </button>
    );
  }
  async function checkout(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const details = Object.fromEntries(new FormData(event.currentTarget));
    requestId.current ||= crypto.randomUUID();
    setSaving(true);
    notify('');
    try {
      const result = await fetch('/api/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...(await authHeaders()) },
        body: JSON.stringify({ ...details, items: basket.items, total, id: requestId.current }),
      });
      const data = await result.json();
      if (!result.ok) {
        if (result.status === 409) {
          open('Bag');
          void mutate();
        }
        notify(data.error);
        return;
      }
      setReceipt(data.id);
      requestId.current = '';
      open('Order received');
      persist({ ...basket, items: [] });
      void mutate();
    } catch {
      notify('Unable to confirm your order. Check your connection and retry.');
    } finally {
      setSaving(false);
    }
  }
  const status = error ? (
    <p role="alert">
      Could not refresh products. <button onClick={() => mutate()}>Retry</button>
    </p>
  ) : isLoading ? (
    <p>Loading products…</p>
  ) : null;
  const matches = products.filter((p) =>
    panel === 'Wishlist'
      ? basket.saved.includes(p.id)
      : `${p.name} ${p.category}`.toLowerCase().includes(query.trim().toLowerCase())
  );
  return (
    <>
      <div className="promo">
        {data &&
          (settings.fee && settings.threshold
            ? `Free delivery on orders of ${money(settings.threshold)}+`
            : 'Free delivery')}{' '}
        {data && <span>✳</span>} Pay on delivery
      </div>
      <header>
        <button className="menu" aria-label="Menu" onClick={() => open('Shop')}>
          <Menu />
        </button>
        <Logo />
        <nav>
          <button onClick={() => open('Shop')}>
            Shop <ChevronDown size={16} />
          </button>
          <button onClick={() => shop('New Arrivals')}>New in</button>
          <button className="sale" onClick={() => shop('Sale')}>
            Sale
          </button>
        </nav>
        <div className="tools">
          <Link href="/account" aria-label="My account">
            <UserRound />
          </Link>
          <button aria-label="Search" onClick={() => open('Search')}>
            <Search />
          </button>
          <button aria-label="Wishlist" onClick={() => open('Wishlist')}>
            <Heart />
            {basket.saved.length > 0 && <small>{basket.saved.length}</small>}
          </button>
          <button aria-label={`Bag, ${count} items`} onClick={() => open('Bag')}>
            <ShoppingBag />
            <span>Bag</span> ({count})
          </button>
        </div>
      </header>
      <main>
        <Hero shop={shop} products={products} details={details} slides={settings.slides} />
        <section className="categories wrap">
          <div className="heading">
            <h2>Shop by category</h2>
            <button onClick={() => shop('All')}>
              Shop all <ArrowUpRight size={18} />
            </button>
          </div>
          <div className="tiles">
            {categories.map((category, i) => (
              <button key={category} className={`bg${i}`} onClick={() => shop(category)}>
                <span>
                  {category}
                  <ArrowUpRight size={19} />
                </span>
                <Image
                  loading={i < 2 ? 'eager' : 'lazy'}
                  unoptimized
                  width={240}
                  height={240}
                  alt=""
                  src={settings.categories[i].image}
                />
              </button>
            ))}
          </div>
        </section>
        <section className="wrap catalog" id="catalog">
          <div className="heading">
            <h2>{filter === 'All' ? 'Shop all' : filter}</h2>
            <select aria-label="Sort products" value={sort} onChange={(e) => setSort(e.target.value)}>
              {['Featured', 'Lowest price', 'Highest price'].map((value) => (
                <option key={value}>{value}</option>
              ))}
            </select>
          </div>
          <div className="filters">
            {[...collections, ...categories].map((value) => (
              <button key={value} aria-pressed={filter === value} onClick={() => setFilter(value)}>
                {value}
              </button>
            ))}
          </div>
          {status}
          {(storageError || storageWarning) && (
            <p role="alert">Browser storage unavailable. Your bag may not persist.</p>
          )}
          {!status && !visible.length && <p>No products in this collection yet.</p>}
          <div className="cards">
            {visible.map((p) => (
              <article key={p.id}>
                <button className="product" onClick={() => details(p)}>
                  <Picture product={p} />
                  <strong>{p.name}</strong>
                  <span>
                    {money(p.price)} {p.previous && p.previous > p.price && <s>{money(p.previous)}</s>}
                  </span>
                  {!p.stock && <span>Sold out</span>}
                </button>
                {like(p)}
              </article>
            ))}
          </div>
        </section>
      </main>
      <footer>
        <Logo />
        <span>Uganda · Pay on delivery</span>
        <Link href="/account">My orders</Link>
        {settings.email && <a href={`mailto:${settings.email}`}>{settings.email}</a>}
        {settings.phone && <a href={`tel:${settings.phone}`}>{settings.phone}</a>}
        {settings.whatsapp.map((number) => (
          <a key={number} href={chatLink(number)} target="_blank" rel="noopener noreferrer">
            WhatsApp {number}
          </a>
        ))}
        <button onClick={() => open('Shop')}>
          Shop <ArrowRight size={18} />
        </button>
      </footer>
      {settings.whatsapp[0] && (
        <a
          className="whatsapp"
          href={chatLink(settings.whatsapp[0])}
          target="_blank"
          rel="noopener noreferrer"
          aria-label="Chat on WhatsApp">
          <MessageCircle />
        </a>
      )}
      <dialog
        ref={dialog}
        aria-labelledby="title"
        onCancel={(e) => {
          if (saving) e.preventDefault();
        }}
        onClick={(e) => {
          if (!saving && e.target === dialog.current) dialog.current.close();
        }}>
        <div className="inside">
          <div className="heading">
            <h2 id="title">{panel === 'Bag' ? `Shopping bag (${count})` : panel}</h2>
            <button aria-label="Close" disabled={saving} onClick={() => dialog.current?.close()}>
              <X />
            </button>
          </div>
          {panel === 'Shop' &&
            [...collections, ...categories].map((value) => (
              <button key={value} className="row" onClick={() => shop(value)}>
                {value === 'All' ? 'Shop all' : value}
                <ArrowRight size={18} />
              </button>
            ))}
          {panel === 'Search' && (
            <input
              ref={search}
              type="search"
              aria-label="Search products"
              placeholder="Search products or categories"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          )}
          {(panel === 'Search' || panel === 'Wishlist') && (
            <>
              {status}
              {!matches.length && !status && (
                <p>
                  {panel === 'Wishlist'
                    ? 'Tap a heart to save a favorite.'
                    : 'No matches. Try another search.'}
                </p>
              )}
              {matches.map((p) => (
                <div className="row" key={p.id}>
                  <button className="mini" onClick={() => details(p)}>
                    <Picture product={p} />
                    <span>
                      {p.name}
                      <br />
                      {money(p.price)}
                    </span>
                  </button>
                  {like(p)}
                </div>
              ))}
            </>
          )}
          {panel === 'Details' &&
            (selected ? (
              <>
                <Picture product={selected} />
                <div className="heading">
                  <h3>{selected.name}</h3>
                  {like(selected)}
                </div>
                <strong>{money(selected.price)}</strong>
                <p>{selected.detail}</p>
                {!!selected.sizes.length && (
                  <div className="filters">
                    {selected.sizes.map((value) => (
                      <button key={value} aria-pressed={value === size} onClick={() => setSize(value)}>
                        {value}
                      </button>
                    ))}
                  </div>
                )}
                <button
                  className="primary"
                  disabled={used(selected.id) >= Math.min(selected.stock, 20)}
                  onClick={() => {
                    change(selected.id, size, 1);
                    open('Bag');
                  }}>
                  {selected.stock === 0
                    ? 'Sold out'
                    : used(selected.id) >= Math.min(selected.stock, 20)
                      ? 'Bag limit reached'
                      : 'Add to bag'}{' '}
                  <ShoppingBag size={20} />
                </button>
              </>
            ) : (
              <p>Product no longer available.</p>
            ))}
          {(panel === 'Bag' || panel === 'Checkout') && (
            <>
              {status}
              {!count ? (
                <>
                  <p>Your bag is empty.</p>
                  <button className="primary" onClick={() => shop('All')}>
                    Explore products
                  </button>
                </>
              ) : (
                <>
                  {lines.map(({ id, size, product, quantity }) => (
                    <div className="row" key={id + size}>
                      {product && <Picture product={product} />}
                      <span>
                        {product?.name ?? id} {size}
                        <br />
                        {product && money(product.price * quantity)}
                      </span>
                      <div className="quantity">
                        {panel === 'Bag' && (
                          <button aria-label={`Decrease ${id}`} onClick={() => change(id, size, -1)}>
                            <Minus size={16} />
                          </button>
                        )}
                        {quantity}
                        {panel === 'Bag' && (
                          <button
                            aria-label={`Increase ${id}`}
                            disabled={!product || used(id) >= Math.min(product.stock, 20)}
                            onClick={() => change(id, size, 1)}>
                            <Plus size={16} />
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                  {unavailable && !isLoading && (
                    <p role="alert">Some items are unavailable. Reduce quantities or remove them.</p>
                  )}
                  <p className="heading">
                    Delivery <span>{fee ? money(fee) : 'Free'}</span>
                  </p>
                  <h3 className="heading">
                    Total <span>{money(total)}</span>
                  </h3>
                  {panel === 'Bag' ? (
                    <button
                      className="primary"
                      disabled={unavailable || !!error}
                      onClick={() => open('Checkout')}>
                      Checkout <ArrowRight size={20} />
                    </button>
                  ) : (
                    <form onSubmit={checkout}>
                      <label>
                        Full name
                        <input name="name" required minLength={2} maxLength={100} autoComplete="name" />
                      </label>
                      <label>
                        Ugandan phone number
                        <input
                          name="phone"
                          type="tel"
                          required
                          pattern="(0|\+256)7[0-9]{8}"
                          placeholder="07XXXXXXXX"
                          autoComplete="tel"
                        />
                      </label>
                      <label>
                        Delivery address
                        <input
                          name="address"
                          required
                          minLength={5}
                          maxLength={400}
                          placeholder="District, town, street and landmark"
                          autoComplete="street-address"
                        />
                      </label>
                      <p>Pay on delivery · No advance payment</p>
                      <button className="primary" disabled={saving || unavailable || !!error}>
                        {saving ? 'Placing order…' : 'Place order'}
                      </button>
                      <button type="button" disabled={saving} onClick={() => open('Bag')}>
                        Edit bag
                      </button>
                    </form>
                  )}
                </>
              )}
            </>
          )}
          {panel === 'Order received' && (
            <>
              <h3>Thank you!</h3>
              <p>Save your order reference: {receipt}</p>
              <p>Payment is due on delivery.</p>
              {settings.whatsapp[0] && (
                <a
                  className="primary"
                  target="_blank"
                  rel="noopener noreferrer"
                  href={chatLink(settings.whatsapp[0], receipt)}>
                  Confirm on WhatsApp <MessageCircle />
                </a>
              )}
            </>
          )}
          {message && <p role="alert">{message}</p>}
          {storageWarning && <p role="alert">Browser storage unavailable. Your bag may not persist.</p>}
        </div>
      </dialog>
    </>
  );
}
