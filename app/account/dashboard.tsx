import { useState, type FormEvent } from 'react';
import Image from 'next/image';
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
        <span className="badge">{order.status}</span>
      </div>
      <p>
        {new Date(order.createdAt).toLocaleDateString('en-UG')} · {order.id}
      </p>
      {order.items.map((item, i) => (
        <div key={i} className="heading">
          <span>
            {item.quantity} × {item.name ?? item.id} {item.size}
          </span>
          {money(item.quantity * item.price)}
        </div>
      ))}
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
      <label>
        Photo URL
        <input
          required
          name="image"
          placeholder="https://images.unsplash.com/…"
          defaultValue={product?.image}
        />
      </label>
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

export default function Dashboard({ user }: { user: string }) {
  const { data, error, mutate } = useSWR<Store & { orders: Order[] }>(
    ['admin', user],
    () => privateRequest('/api/admin'),
    { shouldRetryOnError: false, revalidateOnFocus: false }
  );
  const [tab, setTab] = useState('Products');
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
  if (error) return <p role="alert">{error.message}</p>;
  if (!data) return <p>Loading dashboard…</p>;
  const match = (value: string) => value.toLowerCase().includes(query.toLowerCase().trim());
  return (
    <>
      <div className="heading">
        <h2>Store admin</h2>
        <button
          disabled={busy}
          onClick={() => {
            edit(undefined);
            notify('');
            void mutate();
          }}>
          Refresh
        </button>
      </div>
      <div className="filters">
        {['Products', 'Orders', 'Store settings'].map((name) => (
          <button
            key={name}
            aria-pressed={tab === name}
            disabled={busy}
            onClick={() => {
              setTab(name);
              edit(undefined);
              notify('');
              search('');
            }}>
            {name}
          </button>
        ))}
      </div>
      {message && <p role="status">{message}</p>}
      {tab !== 'Store settings' && editing === undefined && (
        <input
          type="search"
          aria-label={`Search ${tab}`}
          placeholder={`Search ${tab.toLowerCase()}`}
          value={query}
          onChange={(e) => search(e.target.value)}
        />
      )}
      {tab === 'Orders' && (
        <Orders
          orders={data.orders.filter((o) => match(`${o.name} ${o.id} ${o.phone} ${o.status}`))}
          save={save}
          busy={busy}
        />
      )}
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
          <>
            <button
              className="primary"
              onClick={() => {
                notify('');
                edit(null);
              }}>
              + Add product
            </button>
            {data.products
              .filter((p) => match(p.name + ' ' + p.category))
              .map((p) => (
                <button
                  className="row"
                  key={p.id}
                  onClick={() => {
                    notify('');
                    edit(p);
                  }}>
                  <Image unoptimized width={58} height={58} alt="" src={p.image} />
                  <span>
                    {p.name}
                    <br />
                    <small>
                      {p.category} · {money(p.price)}
                    </small>
                  </span>
                  <span className="badge">{p.active ? `${p.stock} left` : 'Archived'}</span> Edit
                </button>
              ))}
          </>
        ))}
    </>
  );
}
