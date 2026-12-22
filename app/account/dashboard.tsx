import { useState, type FormEvent } from 'react';
import Image from 'next/image';
import {
  ArrowUpRight,
  Boxes,
  ChevronRight,
  LayoutDashboard,
  Package,
  Plus,
  RefreshCw,
  Settings2,
  ShoppingBag,
  Wallet,
} from 'lucide-react';
import useSWR from 'swr';
import {
  money,
  collections,
  statuses,
  type Store,
  type Product,
  type Settings,
  type Order,
} from '@/lib/catalog.mts';
import { privateRequest } from '@/lib/browser';
import './dashboard.css';

type Save = (payload: object) => Promise<boolean>;
const split = (value: string) =>
  value
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);

export function Orders({ orders, save, busy }: { orders: Order[]; save?: Save; busy?: boolean }) {
  if (!orders.length) return <p>No orders yet.</p>;
  return orders.map((order) => (
    <article key={order.id} className="sheet">
      <div className="heading">
        <strong>{money(order.total)}</strong>
        <span className="badge" data-state={order.status}>
          {order.status}
        </span>
      </div>
      <p>
        {new Date(order.createdAt).toLocaleDateString('en-UG', { timeZone: 'Africa/Kampala' })} · {order.id}
      </p>
      {order.items.map((item, i) => (
        <div key={i} className="heading">
          <span>
            {item.quantity} × {item.name ?? item.id} {item.size}
          </span>
          {money(item.quantity * item.price)}
        </div>
      ))}
      <div className="heading">
        <span>Delivery</span>
        {money(order.total - order.items.reduce((sum, item) => sum + item.price * item.quantity, 0))}
      </div>
      <p>
        {order.name} · <a href={`tel:${order.phone}`}>{order.phone}</a>
        <br />
        {order.address}
      </p>
      {save && !['delivered', 'cancelled'].includes(order.status) && (
        <form
          className="heading"
          onSubmit={(e) => {
            e.preventDefault();
            const status = new FormData(e.currentTarget).get('status');
            if (status === order.status) return;
            if (
              (status === 'cancelled' || status === 'delivered') &&
              !confirm(
                status === 'cancelled'
                  ? 'Cancel and restore inventory? This cannot be undone.'
                  : 'Mark delivered? This cannot be undone.'
              )
            )
              return;
            void save({ type: 'order', id: order.id, from: order.status, status });
          }}>
          <select key={order.status} name="status" aria-label="Delivery status" defaultValue={order.status}>
            {statuses.map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
          <button className="primary" disabled={busy}>
            Update status
          </button>
        </form>
      )}
    </article>
  ));
}

function PhotoField({ initial = '' }: { initial?: string }) {
  const [url, setUrl] = useState(initial);
  const [failed, setFailed] = useState('');
  const valid =
    /^\/[a-z0-9_-]+\.(webp|jpg|png)$/i.test(url) ||
    (/^https:\/\/[^/\s]+\/[^\s]+$/.test(url) && URL.canParse(url));
  return (
    <div className="photo-field">
      <div className="photo-sample">
        {valid && failed !== url ? (
          <Image
            key={url}
            unoptimized
            width={98}
            height={98}
            src={url}
            alt="Product preview"
            onError={() => setFailed(url)}
          />
        ) : (
          <Package />
        )}
      </div>
      <label>
        Photo URL
        <input
          required
          name="image"
          placeholder="https://images.unsplash.com/…"
          defaultValue={initial}
          onChange={(e) => {
            setFailed('');
            setUrl(e.target.value.trim());
          }}
        />
        {url && (!valid || failed === url) && (
          <small role="alert">Preview unavailable. Check the image link.</small>
        )}
      </label>
    </div>
  );
}

function ProductForm({
  product,
  categories,
  save,
  close,
  busy,
}: {
  product?: Product;
  categories: Settings['categories'];
  save: Save;
  close: () => void;
  busy: boolean;
}) {
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const saved = await save({
      type: 'product',
      id: product?.id ?? '',
      revision: product?.revision ?? 0,
      name: form.get('name'),
      category: form.get('category'),
      image: form.get('image'),
      detail: form.get('detail'),
      price: Number(form.get('price')),
      stock: Number(form.get('stock')),
      previous: form.get('previous') ? Number(form.get('previous')) : undefined,
      fresh: form.has('fresh'),
      active: form.has('active'),
      sizes: split(String(form.get('sizes'))),
    });
    if (saved) close();
  }
  return (
    <form className="sheet" onSubmit={submit}>
      <h3>{product ? 'Edit product' : 'Add product'}</h3>
      <div className="fields">
        <label>
          Name
          <input required name="name" defaultValue={product?.name} />
        </label>
        <label>
          Category
          <select name="category" defaultValue={product?.category}>
            {categories.map((c) => (
              <option key={c.name}>{c.name}</option>
            ))}
          </select>
        </label>
        <label>
          Price (UGX)
          <input required type="number" name="price" min="1" defaultValue={product?.price} />
        </label>
        <label>
          Original price for sales
          <input type="number" name="previous" min="1" defaultValue={product?.previous} />
        </label>
        <label>
          Stock
          <input required type="number" name="stock" min="0" defaultValue={product?.stock ?? 0} />
        </label>
        <label>
          Sizes, comma separated
          <input name="sizes" defaultValue={product?.sizes.join(', ')} />
        </label>
      </div>
      <PhotoField initial={product?.image} />
      <label>
        Description
        <textarea required name="detail" defaultValue={product?.detail} />
      </label>
      <label>
        <input type="checkbox" name="fresh" defaultChecked={product?.fresh} /> New arrival
      </label>
      <label>
        <input type="checkbox" name="active" defaultChecked={product?.active ?? true} /> Published (uncheck to
        archive)
      </label>
      <div className="heading">
        <button type="button" disabled={busy} onClick={close}>
          Cancel
        </button>
        <button className="primary" disabled={busy}>
          Save product
        </button>
      </div>
    </form>
  );
}

function StoreForm({ store, save, busy }: { store: Store; save: Save; busy: boolean }) {
  const [draft, set] = useState(store.settings);
  const [numbers, setNumbers] = useState(draft.whatsapp.join(', '));
  const editSlide = (i: number, patch: Partial<Settings['slides'][number]>) =>
    set({ ...draft, slides: draft.slides.map((s, j) => (i === j ? { ...s, ...patch } : s)) });
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        const fields = new FormData(e.currentTarget);
        void save({
          type: 'settings',
          revision: store.revision,
          ...draft,
          whatsapp: split(numbers),
          fee: Number(fields.get('fee')),
          threshold: Number(fields.get('threshold')),
        });
      }}>
      <section className="sheet">
        <h3>Contacts & delivery</h3>
        <label>
          WhatsApp numbers · first is used for chat and order handoff
          <input
            placeholder="+256XXXXXXXXX, +256XXXXXXXXX"
            value={numbers}
            onChange={(e) => setNumbers(e.target.value)}
          />
        </label>
        <div className="fields">
          <label>
            Store phone
            <input
              type="tel"
              placeholder="+256…"
              value={draft.phone}
              onChange={(e) => set({ ...draft, phone: e.target.value })}
            />
          </label>
          <label>
            Store email
            <input
              type="email"
              value={draft.email}
              onChange={(e) => set({ ...draft, email: e.target.value })}
            />
          </label>
          <label>
            Delivery fee (UGX)
            <input required min="0" type="number" name="fee" defaultValue={draft.fee} />
          </label>
          <label>
            Free delivery from (UGX)
            <input required min="0" type="number" name="threshold" defaultValue={draft.threshold} />
          </label>
        </div>
      </section>
      <section className="sheet">
        <h3>Categories</h3>
        <p>Move products and banner links before renaming or removing a category.</p>
        {draft.categories.map((c, i) => (
          <div className="fields" key={i}>
            {(['name', 'image'] as const).map((field) => (
              <label key={field}>
                {field === 'image' ? 'Photo URL' : 'Category name'}
                <input
                  required
                  value={c[field]}
                  onChange={(e) =>
                    set({
                      ...draft,
                      categories: draft.categories.map((v, j) =>
                        j === i ? { ...v, [field]: e.target.value } : v
                      ),
                    })
                  }
                />
              </label>
            ))}
            <button
              type="button"
              disabled={draft.categories.length === 1}
              onClick={() => set({ ...draft, categories: draft.categories.filter((_, j) => j !== i) })}>
              Remove
            </button>
          </div>
        ))}
        <button
          type="button"
          onClick={() => set({ ...draft, categories: [...draft.categories, { name: '', image: '' }] })}>
          + Add category
        </button>
      </section>
      <h3>Homepage banners</h3>
      {draft.slides.map((s, i) => (
        <section className="sheet" key={i}>
          <div className="heading">
            <strong>Banner {i + 1}</strong>
            <button
              type="button"
              disabled={!i}
              onClick={() => set({ ...draft, slides: [s, ...draft.slides.filter((_, j) => i !== j)] })}>
              Make first
            </button>
            <button
              type="button"
              disabled={draft.slides.length === 1}
              onClick={() => set({ ...draft, slides: draft.slides.filter((_, j) => j !== i) })}>
              Remove
            </button>
          </div>
          <div className="fields">
            {(['title', 'accent', 'action', 'image'] as const).map((field, k) => (
              <label key={field}>
                {['Headline', 'Second line', 'Button label', 'Image URL'][k]}
                <input
                  required
                  maxLength={[18, 18, 24, 1500][k]}
                  value={s[field]}
                  onChange={(e) => editSlide(i, { [field]: e.target.value })}
                />
              </label>
            ))}
            <label>
              Button destination
              <select value={s.filter} onChange={(e) => editSlide(i, { filter: e.target.value })}>
                {[...collections, ...draft.categories.map((c) => c.name)].map((n, j) => (
                  <option key={j}>{n}</option>
                ))}
              </select>
            </label>
            <label>
              Product shortcut
              <select value={s.product} onChange={(e) => editSlide(i, { product: e.target.value })}>
                <option value="">None</option>
                {store.products
                  .filter((p) => p.active)
                  .map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
              </select>
            </label>
          </div>
          <label>
            Caption
            <textarea
              required
              maxLength={180}
              value={s.copy}
              onChange={(e) => editSlide(i, { copy: e.target.value })}
            />
          </label>
          <label>
            <input
              type="checkbox"
              checked={s.photo}
              onChange={(e) => editSlide(i, { photo: e.target.checked })}
            />{' '}
            Full photo instead of transparent artwork
          </label>
        </section>
      ))}
      <div className="sheet heading savebar">
        <button
          type="button"
          disabled={draft.slides.length >= 9}
          onClick={() =>
            set({
              ...draft,
              slides: [
                ...draft.slides,
                {
                  title: '',
                  accent: '',
                  action: 'Shop all',
                  filter: 'All',
                  image: '',
                  product: '',
                  copy: '',
                  photo: true,
                },
              ],
            })
          }>
          + Add banner
        </button>
        <button className="primary" disabled={busy}>
          Save settings
        </button>
      </div>
    </form>
  );
}

const sections = {
  Overview: LayoutDashboard,
  Products: Boxes,
  Orders: ShoppingBag,
  'Store settings': Settings2,
};
type Section = keyof typeof sections;
type AdminData = Store & { orders: Order[] };
const stockLimit = 5;
function availability(p: Product) {
  if (!p.active) return 'Archived';
  if (!p.stock) return 'Sold out';
  return p.stock <= stockLimit ? 'Low stock' : 'In stock';
}
function needsStock(p: Product) {
  return p.active && p.stock <= stockLimit;
}
function ProductRow({ product: p, onClick }: { product: Product; onClick: () => void }) {
  return (
    <button className="item-row" onClick={onClick}>
      <Image unoptimized width={52} height={52} alt="" src={p.image} />
      <span>
        <strong>{p.name}</strong>
        <small>{p.category}</small>
      </span>
      <span className="item-price">{money(p.price)}</span>
      <span className="badge" data-state={availability(p)}>
        {availability(p)} · {p.stock}
      </span>
      <ChevronRight size={17} />
    </button>
  );
}

function Overview({
  data,
  go,
  edit,
}: {
  data: AdminData;
  go: (section: Section, filter?: string, query?: string) => void;
  edit: (product: Product) => void;
}) {
  const delivered = data.orders.filter((o) => o.status === 'delivered');
  const pending = data.orders.filter((o) => o.status === 'pending').length;
  const alerts = data.products.filter(needsStock).sort((a, b) => a.stock - b.stock);
  const metrics = [
    {
      label: 'Delivered sales',
      value: money(delivered.reduce((total, o) => total + o.total, 0)),
      caption: 'Including delivery fees',
      icon: Wallet,
      action: () => go('Orders', 'delivered'),
    },
    {
      label: 'All orders',
      value: data.orders.length,
      caption: `${delivered.length} delivered`,
      icon: ShoppingBag,
      action: () => go('Orders'),
    },
    {
      label: 'Pending orders',
      value: pending,
      caption: 'Awaiting confirmation',
      icon: Package,
      action: () => go('Orders', 'pending'),
    },
    {
      label: 'Stock alerts',
      value: alerts.length,
      caption: `${stockLimit} units or fewer`,
      icon: Boxes,
      action: () => go('Products', 'Stock alerts'),
    },
  ];
  return (
    <>
      <div className="metrics">
        {metrics.map(({ label, value, caption, icon: Icon, action }) => (
          <button key={label} onClick={action}>
            <span>
              <Icon size={19} />
              {label}
              <ArrowUpRight size={16} />
            </span>
            <strong>{value}</strong>
            <small>{caption}</small>
          </button>
        ))}
      </div>
      <div className="admin-panel">
        <div className="panel-title">
          <h3>Recent orders</h3>
          <button onClick={() => go('Orders')}>
            View all <ArrowUpRight size={16} />
          </button>
        </div>
        {data.orders.length === 0 && (
          <p className="empty">New orders will appear here when customers check out.</p>
        )}
        {data.orders.slice(0, 5).map((order) => (
          <button className="order-row" key={order.id} onClick={() => go('Orders', '', order.id)}>
            <span>
              <strong>{order.name}</strong>
              <small>
                #{order.id.slice(0, 8)} ·{' '}
                {new Date(order.createdAt).toLocaleDateString('en-UG', { timeZone: 'Africa/Kampala' })}
              </small>
            </span>
            <span>{money(order.total)}</span>
            <span className="badge" data-state={order.status}>
              {order.status}
            </span>
            <ChevronRight size={17} />
          </button>
        ))}
      </div>
      <div className="admin-panel">
        <div className="panel-title">
          <h3>Stock alerts</h3>
          <button onClick={() => go('Products', 'Stock alerts')}>
            Review stock <ArrowUpRight size={16} />
          </button>
        </div>
        {!alerts.length && <p className="empty">No published products need restocking.</p>}
        {alerts.slice(0, 5).map((p) => (
          <ProductRow key={p.id} product={p} onClick={() => edit(p)} />
        ))}
      </div>
    </>
  );
}

export default function Dashboard({ user }: { user: string }) {
  const { data, error, mutate, isValidating } = useSWR<AdminData>(
    ['admin', user],
    () => privateRequest('/api/admin'),
    { shouldRetryOnError: false, revalidateOnFocus: false }
  );
  const [tab, setTab] = useState<Section>('Overview');
  const [filter, setFilter] = useState('');
  const [category, setCategory] = useState('');
  const [editing, edit] = useState<Product | null>();
  const [busy, setBusy] = useState(false);
  const [message, notify] = useState('');
  const [query, search] = useState('');
  const save: Save = async (payload) => {
    setBusy(true);
    notify('');
    try {
      await privateRequest('/api/admin', payload);
      await mutate();
      notify('Changes saved.');
      return true;
    } catch (e) {
      notify(e instanceof Error ? e.message : 'Could not save changes.');
      return false;
    } finally {
      setBusy(false);
    }
  };
  function go(section: Section, selection = '', term = '') {
    setTab(section);
    setFilter(selection);
    setCategory('');
    search(term);
    edit(undefined);
    notify('');
    window.scrollTo(0, 0);
  }
  function openProduct(product: Product | null) {
    if (tab !== 'Products') go('Products');
    notify('');
    edit(product);
    window.scrollTo(0, 0);
  }
  if (error)
    return (
      <div className="sheet">
        <p role="alert">{error.message}</p>
        <button className="primary" disabled={isValidating} onClick={() => void mutate()}>
          Retry
        </button>
      </div>
    );
  if (!data) return <p>Loading dashboard…</p>;
  const match = (value: string) => value.toLowerCase().includes(query.toLowerCase().trim());
  const orders = data.orders.filter(
    (o) =>
      (!filter || o.status === filter) &&
      match(`${o.name} ${o.id} ${o.phone} ${o.status} ${o.items.map((i) => i.name ?? i.id).join(' ')}`)
  );
  const products = data.products.filter(
    (p) =>
      match(`${p.name} ${p.category}`) &&
      (!category || p.category === category) &&
      (!filter || (filter === 'Stock alerts' ? needsStock(p) : filter === availability(p)))
  );
  const listing = tab === 'Products' && editing === undefined;
  const results = listing ? products.length : orders.length;
  return (
    <div className="dashboard">
      <aside aria-label="Admin sections">
        <small>Store admin</small>
        {(Object.keys(sections) as Section[]).map((name) => {
          const Icon = sections[name];
          return (
            <button key={name} aria-pressed={tab === name} disabled={busy} onClick={() => go(name)}>
              <Icon size={19} />
              {name}
            </button>
          );
        })}
      </aside>
      <section className="admin-content">
        <div className="admin-title">
          <h2>{tab}</h2>
          {editing === undefined && tab !== 'Store settings' && (
            <button
              className="refresh"
              aria-label="Refresh dashboard"
              disabled={busy || isValidating}
              onClick={() => {
                notify('');
                void mutate();
              }}>
              <RefreshCw size={17} />
            </button>
          )}
          {(tab === 'Overview' || listing) && (
            <button className="primary" disabled={busy} onClick={() => openProduct(null)}>
              <Plus size={18} /> Add product
            </button>
          )}
        </div>
        {message && <p role="status">{message}</p>}
        {tab === 'Overview' && <Overview data={data} go={go} edit={openProduct} />}
        {(tab === 'Orders' || listing) && (
          <>
            <div className="toolbar">
              <input
                type="search"
                aria-label={`Search ${tab}`}
                placeholder={listing ? 'Search by name or category' : 'Customer, phone, product or order ID'}
                value={query}
                onChange={(e) => search(e.target.value)}
              />
              {listing && (
                <select
                  aria-label="Category filter"
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}>
                  <option value="">All categories</option>
                  {data.settings.categories.map((c) => (
                    <option key={c.name}>{c.name}</option>
                  ))}
                </select>
              )}
              <select
                aria-label={listing ? 'Stock filter' : 'Delivery filter'}
                value={filter}
                onChange={(e) => setFilter(e.target.value)}>
                <option value="">{listing ? 'All inventory' : 'All statuses'}</option>
                {(listing ? ['Stock alerts', 'Low stock', 'Sold out', 'In stock', 'Archived'] : statuses).map(
                  (s) => (
                    <option value={s} key={s}>
                      {s[0].toUpperCase() + s.slice(1)}
                    </option>
                  )
                )}
              </select>
            </div>
            <div className="result-count">
              {results} {tab.toLowerCase()}
              {(query || filter || category) && <button onClick={() => go(tab)}>Clear filters</button>}
            </div>
            {!results && (
              <p className="empty admin-panel">
                {query || filter || category
                  ? 'No matching records. Try clearing the filters.'
                  : `No ${tab.toLowerCase()} yet.`}
              </p>
            )}
          </>
        )}
        {tab === 'Orders' && !!orders.length && <Orders orders={orders} save={save} busy={busy} />}
        {tab === 'Store settings' && <StoreForm key={data.revision} store={data} save={save} busy={busy} />}
        {tab === 'Products' &&
          (editing !== undefined ? (
            <ProductForm
              product={editing ?? undefined}
              categories={data.settings.categories}
              save={save}
              close={() => edit(undefined)}
              busy={busy}
            />
          ) : (
            !!products.length && (
              <div className="admin-panel">
                {products.map((p) => (
                  <ProductRow key={p.id} product={p} onClick={() => openProduct(p)} />
                ))}
              </div>
            )
          ))}
      </section>
    </div>
  );
}
