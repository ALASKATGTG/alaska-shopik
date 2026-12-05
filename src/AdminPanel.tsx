import { useEffect, useState, type FormEvent } from 'react'
import { ArrowLeft, ImagePlus, LogOut, Pencil, Plus, Save, Trash2, X } from 'lucide-react'
import { supabase } from './lib/supabase'
import { ReviewModeration } from './ProductReviews'

const ADMIN_UID = '6fdb13ff-41ae-4737-a109-357b7f38c993'
const categories = ['Футболки', 'Худи', 'Брюки', 'Верхняя одежда', 'Аксессуары']
const money = (price: number) => new Intl.NumberFormat('ru-RU').format(price) + ' ₽'

type ProductRow = {
  id: string
  name: string
  category: string
  price: number
  old_price: number | null
  image: string
  tag: string | null
  description: string
  sizes: string[] | null
  colors: string[] | null
  active: boolean
  premium_only?: boolean
  stock_tracking?: boolean
  stock?: Record<string, number> | null
}

const emptyForm = {
  name: '',
  category: 'Худи',
  price: '',
  old_price: '',
  tag: '',
  description: '',
  sizes: 'S, M, L, XL',
  colors: 'Чёрный, Серый',
  active: true,
  premium_only: false,
  stock_tracking: false,
  stock: {} as Record<string, number>,
  image: '',
}

export default function AdminPanel() {
  const [checking, setChecking] = useState(true)
  const [userId, setUserId] = useState<string | null>(null)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [loginError, setLoginError] = useState('')
  const [products, setProducts] = useState<ProductRow[]>([])
  const [loading, setLoading] = useState(false)
  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState('')
  const [form, setForm] = useState(emptyForm)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [photo, setPhoto] = useState<File | null>(null)
  const [preview, setPreview] = useState('')
  const [orders, setOrders] = useState<any[]>([])
  const [ordersLoading, setOrdersLoading] = useState(false)
  const [orderSearch, setOrderSearch] = useState('')
  const [orderStatusFilter, setOrderStatusFilter] = useState('Все')
  const [customerSearch, setCustomerSearch] = useState('')
  const [customerProfiles, setCustomerProfiles] = useState<Record<string, any>>({})
  const [promoCodes, setPromoCodes] = useState<any[]>([])
  const [promoCode, setPromoCode] = useState('')
  const [promoType, setPromoType] = useState<'percent' | 'fixed'>('percent')
  const [promoValue, setPromoValue] = useState('10')
  const [promoMinOrder, setPromoMinOrder] = useState('0')
  const [promoMaxUses, setPromoMaxUses] = useState('')
  const [promoExpires, setPromoExpires] = useState('')
  const [promoSaving, setPromoSaving] = useState(false)
  const [promoPremiumOnly, setPromoPremiumOnly] = useState(false)
  const [restockRequests, setRestockRequests] = useState<any[]>([])
  const [restockLoading, setRestockLoading] = useState(false)

  const isAdmin = userId === ADMIN_UID
  const nonCancelledOrders = orders.filter(order => order.status !== 'Отменён')
  const completedOrders = orders.filter(order => order.status === 'Завершён')
  const revenue = completedOrders.reduce((sum, order) => sum + Number(order.total || 0), 0)
  const averageOrder = completedOrders.length ? revenue / completedOrders.length : 0
  const newOrdersCount = orders.filter(order => order.status === 'Новый').length
  const salesMonths = Array.from({ length: 6 }, (_, index) => {
    const date = new Date()
    date.setDate(1)
    date.setMonth(date.getMonth() - (5 - index))
    const year = date.getFullYear()
    const month = date.getMonth()
    const total = completedOrders
      .filter(order => {
        const created = new Date(order.created_at)
        return created.getFullYear() === year && created.getMonth() === month
      })
      .reduce((sum, order) => sum + Number(order.total || 0), 0)
    return {
      key: `${year}-${month}`,
      label: date.toLocaleDateString('ru-RU', { month: 'short' }).replace('.', '').toUpperCase(),
      total,
    }
  })
  const maxMonthlySales = Math.max(1, ...salesMonths.map(month => month.total))
  const bestSellingProducts = Object.values(completedOrders.reduce((groups: Record<string, { name: string; quantity: number; revenue: number }>, order) => {
    const items = Array.isArray(order.items) ? order.items : []
    items.forEach((item: any) => {
      const name = String(item.name || 'Товар')
      if (!groups[name]) groups[name] = { name, quantity: 0, revenue: 0 }
      groups[name].quantity += Math.max(0, Number(item.quantity) || 0)
      groups[name].revenue += Number(item.line_total) || 0
    })
    return groups
  }, {})).sort((left, right) => right.quantity - left.quantity).slice(0, 5)
  const todayKey = new Date().toLocaleDateString('ru-RU')
  const monthKey = new Date().getMonth()
  const yearKey = new Date().getFullYear()
  const todayOrders = orders.filter(order => new Date(order.created_at).toLocaleDateString('ru-RU') === todayKey)
  const monthOrders = orders.filter(order => {
    const date = new Date(order.created_at)
    return date.getMonth() === monthKey && date.getFullYear() === yearKey
  })
  const todayRevenue = todayOrders.filter(order => order.status !== 'Отменён').reduce((sum, order) => sum + Number(order.total || 0), 0)
  const monthRevenue = monthOrders.filter(order => order.status !== 'Отменён').reduce((sum, order) => sum + Number(order.total || 0), 0)
  const customers = Object.values(orders.reduce((groups: Record<string, any>, order) => {
    const phone = String(order.phone || '').replace(/[^0-9+]/g, '')
    const key = phone || `${String(order.customer_name || 'Покупатель').trim().toLocaleLowerCase('ru')}|${String(order.city || '').trim().toLocaleLowerCase('ru')}`
    if (!groups[key]) groups[key] = { key, user_id: order.user_id || null, name: order.customer_name || 'Покупатель', phone: order.phone || '', city: order.city || '', orders: [], spent: 0, lastOrderAt: order.created_at }
    groups[key].orders.push(order)
    if (!groups[key].user_id && order.user_id) groups[key].user_id = order.user_id
    if (order.status === 'Завершён') groups[key].spent += Number(order.total || 0)
    if (new Date(order.created_at).getTime() > new Date(groups[key].lastOrderAt).getTime()) {
      groups[key].lastOrderAt = order.created_at
      groups[key].name = order.customer_name || groups[key].name
      groups[key].city = order.city || groups[key].city
    }
    return groups
  }, {})).sort((a: any, b: any) => new Date(b.lastOrderAt).getTime() - new Date(a.lastOrderAt).getTime())
  const filteredCustomers = customers.filter((customer: any) =>
    [customer.name, customer.phone, customer.city].some(value =>
      String(value || '').toLocaleLowerCase('ru').includes(customerSearch.trim().toLocaleLowerCase('ru'))
    )
  )
  const filteredOrders = orders.filter(order => {
    const query = orderSearch.trim().toLocaleLowerCase('ru')
    const matchesQuery = !query || [order.order_number, order.customer_name, order.phone, order.city]
      .some(value => String(value || '').toLocaleLowerCase('ru').includes(query))
    const matchesStatus = orderStatusFilter === 'Все' || order.status === orderStatusFilter
    return matchesQuery && matchesStatus
  })

  const stockAlerts = products.flatMap(product => {
    if (!product.stock_tracking) return []
    const entries = Object.entries(product.stock || {})
    if (!entries.length) return [{ productId: product.id, productName: product.name, variant: 'Остатки не заполнены', quantity: 0, unconfigured: true }]
    return entries.map(([key, rawQuantity]) => {
      const [size, color] = key.split('|||')
      return {
        productId: product.id,
        productName: product.name,
        variant: [size, color].filter(Boolean).join(' · ') || 'Вариант',
        quantity: Math.max(0, Number(rawQuantity) || 0),
        unconfigured: false,
      }
    }).filter(item => item.quantity <= 3)
  })
  const outOfStockCount = stockAlerts.filter(item => item.quantity === 0).length
  const lowStockCount = stockAlerts.filter(item => item.quantity > 0 && item.quantity <= 3).length

  const exportOrdersCsv = () => {
    const cell = (value: unknown) => {
      let text = String(value ?? '')
      if (['=', '+', '@', '-'].includes(text[0])) text = "'" + text
      return '"' + text.replace(/"/g, '""') + '"'
    }
    const header = [
      'Номер заказа', 'Дата', 'Клиент', 'Телефон', 'Город', 'Адрес',
      'Доставка', 'Товары', 'Сумма, RUB', 'Статус заказа',
      'Статус доставки', 'Трек-номер', 'Ссылка отслеживания', 'Комментарий',
    ]
    const rows = filteredOrders.map(order => {
      const items = (Array.isArray(order.items) ? order.items : []).map((item: any) =>
        [item.name, item.size, item.color, 'x' + item.quantity, money(Number(item.line_total || 0))].filter(Boolean).join(' / ')
      ).join(' | ')
      return [
        order.order_number,
        new Date(order.created_at).toLocaleString('ru-RU'),
        order.customer_name,
        order.phone,
        order.city,
        order.address,
        order.delivery_method,
        items,
        Number(order.total || 0),
        order.status,
        order.delivery_status,
        order.tracking_number,
        order.tracking_url,
        order.comment,
      ]
    })
    const csv = String.fromCharCode(0xFEFF) + [header, ...rows].map(row => row.map(cell).join(';')).join(String.fromCharCode(13, 10))
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `alaska-orders-${new Date().toISOString().slice(0, 10)}.csv`
    document.body.appendChild(link)
    link.click()
    link.remove()
    URL.revokeObjectURL(url)
  }

  useEffect(() => {
    let alive = true
    supabase.auth.getSession().then(({ data }) => {
      if (!alive) return
      const id = data.session?.user.id ?? null
      setUserId(id === ADMIN_UID ? id : null)
      if (id && id !== ADMIN_UID) void supabase.auth.signOut()
      setChecking(false)
    })
    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      const id = session?.user.id ?? null
      if (id && id !== ADMIN_UID) {
        void supabase.auth.signOut()
        setUserId(null)
        setLoginError('У этого аккаунта нет доступа к панели.')
        return
      }
      setUserId(id)
    })
    return () => {
      alive = false
      listener.subscription.unsubscribe()
    }
  }, [])

  useEffect(() => {
    if (isAdmin) {
      void loadProducts()
      void loadOrders()
      void loadPromoCodes()
      void loadCustomerProfiles()
      void loadRestockRequests()
    }
  }, [isAdmin])

  const loadProducts = async () => {
    setLoading(true)
    setMessage('')
    const { data, error } = await supabase
      .from('products')
      .select('*')
      .order('created_at', { ascending: false })
    if (error) setMessage('Ошибка загрузки: ' + error.message)
    else setProducts((data ?? []) as ProductRow[])
    setLoading(false)
  }

  const loadOrders = async () => {
    setOrdersLoading(true)
    const { data, error } = await supabase
      .from('orders')
      .select('*')
      .order('created_at', { ascending: false })
    if (!error) setOrders(data ?? [])
    else setMessage('Ошибка загрузки заказов: ' + error.message)
    setOrdersLoading(false)
  }

  const loadRestockRequests = async () => {
    setRestockLoading(true)
    const { data, error } = await supabase.from('restock_requests').select('*').order('created_at', { ascending: false })
    if (error) setMessage('Ошибка загрузки заявок на поступление: ' + error.message)
    else setRestockRequests(data ?? [])
    setRestockLoading(false)
  }

  const updateRestockStatus = async (request: any, status: string) => {
    const { error } = await supabase.from('restock_requests').update({ status, updated_at: new Date().toISOString() }).eq('id', request.id)
    if (error) setMessage('Не удалось обновить заявку: ' + error.message)
    else { setRestockRequests(current => current.map(item => item.id === request.id ? { ...item, status } : item)); setMessage('Статус заявки обновлён.') }
  }

  const loadCustomerProfiles = async () => {
    const { data, error } = await supabase.from('customer_profiles').select('*')
    if (error) { setMessage('Ошибка загрузки профилей клиентов: ' + error.message); return }
    setCustomerProfiles(Object.fromEntries((data ?? []).map((profile: any) => [profile.user_id, profile])))
  }

  const saveCustomerProfile = async (userId: string, values: any) => {
    const payload = {
      user_id: userId,
      note: String(values.note || '').slice(0, 1000),
      discount_percent: Math.max(0, Math.min(100, Number(values.discount_percent) || 0)),
      is_blocked: Boolean(values.is_blocked),
      premium_until: values.premium_until ? new Date(values.premium_until).toISOString() : null,
      premium_cashback_percent: Math.max(0, Math.min(100, Number.isFinite(Number(values.premium_cashback_percent)) ? Number(values.premium_cashback_percent) : 5)),
      weekly_discount_percent: Math.max(0, Math.min(100, Number.isFinite(Number(values.weekly_discount_percent)) ? Number(values.weekly_discount_percent) : 10)),
      updated_at: new Date().toISOString(),
    }
    const { error } = await supabase.from('customer_profiles').upsert(payload, { onConflict: 'user_id' })
    if (error) setMessage('Не удалось сохранить профиль клиента: ' + error.message)
    else { setCustomerProfiles(current => ({ ...current, [userId]: payload })); setMessage('Профиль клиента сохранён.') }
  }

  const loadPromoCodes = async () => {
    const { data, error } = await supabase.from('promo_codes')
      .select('*').order('created_at', { ascending: false })
    if (error) setMessage('Ошибка загрузки промокодов: ' + error.message)
    else setPromoCodes(data ?? [])
  }

  const createPromoCode = async (event: FormEvent) => {
    event.preventDefault()
    const code = promoCode.trim().toUpperCase().replace(/\\s+/g, '')
    const value = Number(promoValue)
    if (!/^[A-Z0-9_-]{3,40}$/.test(code) || !Number.isFinite(value) || value <= 0 ||
      (promoType === 'percent' && value > 100)) {
      setMessage('Проверь код и размер скидки. Процент должен быть от 1 до 100.')
      return
    }
    setPromoSaving(true)
    const { error } = await supabase.from('promo_codes').insert({
      code, discount_type: promoType, discount_value: value,
      min_order: Math.max(0, Number(promoMinOrder) || 0),
      max_uses: promoMaxUses ? Math.max(1, Number(promoMaxUses)) : null,
      expires_at: promoExpires ? new Date(promoExpires).toISOString() : null,
      active: true,
      premium_only: promoPremiumOnly,
    })
    setPromoSaving(false)
    if (error) setMessage('Не удалось создать промокод: ' + error.message)
    else {
      setMessage('Промокод создан.')
      setPromoCode('')
      setPromoValue('10')
      setPromoMinOrder('0')
      setPromoMaxUses('')
      setPromoExpires('')
      setPromoPremiumOnly(false)
      await loadPromoCodes()
    }
  }

  const togglePromoCode = async (promo: any) => {
    const { error } = await supabase.from('promo_codes')
      .update({ active: !promo.active }).eq('id', promo.id)
    if (error) setMessage('Не удалось изменить промокод: ' + error.message)
    else setPromoCodes(current => current.map(item => item.id === promo.id ? { ...item, active: !item.active } : item))
  }

  const deletePromoCode = async (promo: any) => {
    if (!window.confirm(`Удалить промокод ${promo.code}?`)) return
    const { error } = await supabase.from('promo_codes').delete().eq('id', promo.id)
    if (error) setMessage('Не удалось удалить промокод: ' + error.message)
    else setPromoCodes(current => current.filter(item => item.id !== promo.id))
  }

  const updateOrderStatus = async (id: string, status: string) => {
    const { error } = await supabase.from('orders').update({ status }).eq('id', id)
    if (error) setMessage('Не удалось обновить заказ: ' + error.message)
    else {
      setOrders(current => current.map(order => order.id === id ? { ...order, status } : order))
      setMessage('Статус заказа обновлён.')
    }
  }

  const updateOrderDelivery = async (order: any) => {
    const payload = {
      delivery_status: order.delivery_status || 'Ожидает отправки',
      tracking_number: order.tracking_number?.trim() || null,
      tracking_url: order.tracking_url?.trim() || null,
    }
    const { error } = await supabase.from('orders').update(payload).eq('id', order.id)
    if (error) setMessage('Не удалось сохранить доставку: ' + error.message)
    else {
      setOrders(current => current.map(item => item.id === order.id ? { ...item, ...payload } : item))
      setMessage('Данные доставки сохранены.')
    }
  }

  const signIn = async (event: FormEvent) => {
    event.preventDefault()
    setLoginError('')
    const { data, error } = await supabase.auth.signInWithPassword({ email, password })
    if (error) {
      setLoginError('Не удалось войти. Проверь email и пароль.')
      return
    }
    if (data.user?.id !== ADMIN_UID) {
      await supabase.auth.signOut()
      setLoginError('Доступ запрещён: этот аккаунт не является администратором.')
      return
    }
    setUserId(data.user.id)
    setPassword('')
  }

  const resetForm = () => {
    setForm(emptyForm)
    setEditingId(null)
    setPhoto(null)
    setPreview('')
  }

  const editProduct = (product: ProductRow) => {
    setEditingId(product.id)
    setForm({
      name: product.name ?? '',
      category: product.category ?? 'Худи',
      price: String(product.price ?? ''),
      old_price: product.old_price == null ? '' : String(product.old_price),
      tag: product.tag ?? '',
      description: product.description ?? '',
      sizes: (product.sizes ?? []).join(', '),
      colors: (product.colors ?? []).join(', '),
      active: product.active,
      premium_only: Boolean(product.premium_only),
      stock_tracking: Boolean(product.stock_tracking),
      stock: product.stock && typeof product.stock === 'object' ? product.stock : {},
      image: product.image ?? '',
    })
    setPhoto(null)
    setPreview(product.image ?? '')
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const saveProduct = async (event: FormEvent) => {
    event.preventDefault()
    if (!form.name.trim() || !form.price || Number(form.price) <= 0) {
      setMessage('Укажи название и корректную цену товара.')
      return
    }
    setSaving(true)
    setMessage('')
    let imageUrl = form.image

    if (photo) {
      const extension = photo.name.split('.').pop()?.toLowerCase() || 'jpg'
      const path = `${crypto.randomUUID()}.${extension}`
      const { error: uploadError } = await supabase.storage
        .from('product-images')
        .upload(path, photo, { upsert: false, contentType: photo.type })
      if (uploadError) {
        setMessage('Не удалось загрузить фото: ' + uploadError.message)
        setSaving(false)
        return
      }
      imageUrl = supabase.storage.from('product-images').getPublicUrl(path).data.publicUrl
    }

    const payload = {
      name: form.name.trim(),
      category: form.category,
      price: Number(form.price),
      old_price: form.old_price ? Number(form.old_price) : null,
      image: imageUrl,
      tag: form.tag.trim() || null,
      description: form.description.trim(),
      sizes: form.sizes.split(',').map(value => value.trim()).filter(Boolean),
      colors: form.colors.split(',').map(value => value.trim()).filter(Boolean),
      active: form.active,
      premium_only: form.premium_only,
      stock_tracking: form.stock_tracking,
      stock: form.stock_tracking ? Object.fromEntries(form.sizes.split(',').map(value => value.trim()).filter(Boolean).flatMap(size => form.colors.split(',').map(value => value.trim()).filter(Boolean).map(color => { const key = size + '|||' + color; return [key, Math.max(0, Math.floor(Number(form.stock?.[key]) || 0))] }))) : {},
    }

    const result = editingId
      ? await supabase.from('products').update(payload).eq('id', editingId)
      : await supabase.from('products').insert(payload)

    if (result.error) setMessage('Ошибка сохранения: ' + result.error.message)
    else {
      setMessage(editingId ? 'Изменения сохранены.' : 'Товар добавлен.')
      resetForm()
      await loadProducts()
    }
    setSaving(false)
  }

  const deleteProduct = async (product: ProductRow) => {
    if (!window.confirm(`Удалить товар «${product.name}»?`)) return
    const { error } = await supabase.from('products').delete().eq('id', product.id)
    if (error) setMessage('Ошибка удаления: ' + error.message)
    else {
      setProducts(current => current.filter(item => item.id !== product.id))
      setMessage('Товар удалён.')
      if (editingId === product.id) resetForm()
    }
  }

  const toggleActive = async (product: ProductRow) => {
    const { error } = await supabase.from('products')
      .update({ active: !product.active }).eq('id', product.id)
    if (error) setMessage('Не удалось изменить наличие: ' + error.message)
    else setProducts(current => current.map(item =>
      item.id === product.id ? { ...item, active: !item.active } : item
    ))
  }

  const logout = async () => {
    await supabase.auth.signOut()
    setUserId(null)
  }

  if (checking) {
    return <div className="admin-screen"><p className="admin-muted">ПРОВЕРКА ДОСТУПА...</p></div>
  }

  if (!isAdmin) {
    return (
      <main className="admin-screen">
        <a className="admin-back" href={window.location.pathname + window.location.search}>
          <ArrowLeft size={16} /> НА ГЛАВНУЮ
        </a>
        <form className="admin-login" onSubmit={signIn}>
          <span className="admin-kicker">ALASKA STORE / PRIVATE ACCESS</span>
          <h1>ADMIN<span>.</span></h1>
          <p>Войди в аккаунт администратора магазина.</p>
          <label>Email<input type="email" autoComplete="username" value={email} onChange={e => setEmail(e.target.value)} required /></label>
          <label>Пароль<input type="password" autoComplete="current-password" value={password} onChange={e => setPassword(e.target.value)} required /></label>
          {loginError && <p className="admin-error">{loginError}</p>}
          <button className="admin-primary" type="submit">ВОЙТИ В ПАНЕЛЬ</button>
          <span className="admin-security">Доступ защищён Supabase Auth и RLS.</span>
        </form>
      </main>
    )
  }

  return (
    <main className="admin-screen">
      <header className="admin-topbar">
        <a className="admin-brand" href={window.location.pathname + window.location.search}>ALASKA<span>®</span></a>
        <div>
          <span className="admin-status">ADMIN ACCESS</span>
          <button className="admin-logout" onClick={logout}><LogOut size={15} /> ВЫЙТИ</button>
        </div>
      </header>

      <section className="admin-content">
        <div className="admin-heading">
          <div>
            <span className="admin-kicker">CONTROL CENTER / 001</span>
            <h1>PRODUCTS<span>.</span></h1>
            <p>Управление каталогом ALASKA STORE</p>
          </div>
          <div className="admin-total"><strong>{products.length.toString().padStart(2, '0')}</strong><span>ТОВАРОВ</span></div>
        </div>

        <section id="admin-overview" className="admin-dashboard-stats" aria-label="Статистика магазина">
          <article><span>ВЫРУЧКА</span><strong>{money(revenue)}</strong><small>По завершённым заказам</small></article>
          <article><span>ВСЕ ЗАКАЗЫ</span><strong>{orders.length}</strong><small>{nonCancelledOrders.length} без отменённых</small></article>
          <article><span>НОВЫЕ</span><strong>{newOrdersCount}</strong><small>Ожидают обработки</small></article>
          <article><span>СРЕДНИЙ ЧЕК</span><strong>{money(averageOrder)}</strong><small>По завершённым заказам</small></article>
          <article><span>ВЫРУЧКА СЕГОДНЯ</span><strong>{money(todayRevenue)}</strong><small>{todayOrders.length} заказ(ов) за сегодня</small></article>
          <article><span>ВЫРУЧКА ЗА МЕСЯЦ</span><strong>{money(monthRevenue)}</strong><small>{monthOrders.length} заказ(ов) в этом месяце</small></article>
        </section>

        <section className="admin-analytics" aria-label="Аналитика продаж">
          <div className="admin-analytics-panel">
            <div className="admin-list-heading"><div><span className="admin-kicker">SALES OVERVIEW</span><h2>ДИНАМИКА ПРОДАЖ</h2></div><span className="admin-analytics-caption">Завершённые заказы · ₽</span></div>
            <div className="admin-sales-chart">
              {salesMonths.map(month => (
                <div className="admin-sales-column" key={month.key}>
                  <strong>{month.total ? money(month.total) : '—'}</strong>
                  <div className="admin-sales-track"><span style={{ height: `${month.total ? Math.max(5, month.total / maxMonthlySales * 100) : 0}%` }} /></div>
                  <small>{month.label}</small>
                </div>
              ))}
            </div>
          </div>
          <div className="admin-analytics-panel">
            <div className="admin-list-heading"><div><span className="admin-kicker">TOP PRODUCTS</span><h2>ПОПУЛЯРНЫЕ ТОВАРЫ</h2></div></div>
            {bestSellingProducts.length ? <div className="admin-top-products">
              {bestSellingProducts.map((product, index) => (
                <div className="admin-top-product" key={product.name}>
                  <span className="admin-top-product-rank">{String(index + 1).padStart(2, '0')}</span>
                  <div><strong>{product.name}</strong><small>{product.quantity} шт. продано</small></div>
                  <b>{money(product.revenue)}</b>
                </div>
              ))}
            </div> : <p className="admin-muted">Топ появится после завершения первых заказов.</p>}
          </div>
        </section>

        <nav className="admin-section-nav" aria-label="Разделы панели">
          <a href="#admin-overview">ОБЗОР</a>
          <a href="#admin-product-form">ТОВАРЫ</a>
          <a href="#admin-promos">ПРОМОКОДЫ <span>{promoCodes.length}</span></a>
          <a href="#admin-restock">ПОСТУПЛЕНИЯ <span>{restockRequests.filter(item => item.status === 'waiting').length}</span></a>
          <a href="#admin-orders">ЗАКАЗЫ <span>{orders.length}</span></a>
          <a href="#admin-customers">КЛИЕНТЫ <span>{customers.length}</span></a>
          <a href="#admin-reviews">ОТЗЫВЫ</a>
        </nav>

        <form id="admin-product-form" className="admin-form" onSubmit={saveProduct}>
          <div className="admin-form-title">
            <div><span className="admin-kicker">{editingId ? 'EDIT PRODUCT' : 'NEW PRODUCT'}</span><h2>{editingId ? 'РЕДАКТИРОВАНИЕ' : 'ДОБАВИТЬ ТОВАР'}</h2></div>
            {editingId && <button type="button" className="admin-quiet" onClick={resetForm}><X size={15} /> ОТМЕНА</button>}
          </div>

          <div className="admin-form-grid">
            <label className="admin-field admin-wide">Название товара<input value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} placeholder="ALASKA OVERSIZE HOODIE" required /></label>
            <label className="admin-field">Категория<select value={form.category} onChange={e => setForm({ ...form, category: e.target.value })}>{categories.map(item => <option key={item}>{item}</option>)}</select></label>
            <label className="admin-field">Цена, ₽<input type="number" min="1" step="1" value={form.price} onChange={e => setForm({ ...form, price: e.target.value })} required /></label>
            <label className="admin-field">Старая цена, ₽<input type="number" min="0" step="1" value={form.old_price} onChange={e => setForm({ ...form, old_price: e.target.value })} /></label>
            <label className="admin-field">Метка<input value={form.tag} onChange={e => setForm({ ...form, tag: e.target.value })} placeholder="NEW / BESTSELLER" /></label>
            <label className="admin-field admin-wide">Описание<textarea rows={3} value={form.description} onChange={e => setForm({ ...form, description: e.target.value })} placeholder="Описание товара..." /></label>
            <label className="admin-field">Размеры<input value={form.sizes} onChange={e => setForm({ ...form, sizes: e.target.value })} placeholder="S, M, L, XL" /></label>
            <label className="admin-field">Цвета<input value={form.colors} onChange={e => setForm({ ...form, colors: e.target.value })} placeholder="Чёрный, Серый" /></label>
            <label className="admin-field admin-wide">ТОЛЬКО ДЛЯ ALASKA VIP <input type="checkbox" checked={form.premium_only} onChange={e => setForm({ ...form, premium_only: e.target.checked })} /></label>
            <label className="admin-field admin-wide admin-stock-toggle"><input type="checkbox" checked={form.stock_tracking} onChange={e => setForm({ ...form, stock_tracking: e.target.checked })} /> Вести складские остатки для этого товара</label>
            {form.stock_tracking && <div className="admin-field admin-wide">
              <span className="admin-label">ОСТАТКИ ПО РАЗМЕРАМ И ЦВЕТАМ</span>
              <div className="admin-stock-grid">
                {form.sizes.split(',').map(value => value.trim()).filter(Boolean).flatMap(size => form.colors.split(',').map(value => value.trim()).filter(Boolean).map(color => {
                  const key = size + '|||' + color
                  return <label className="admin-stock-cell" key={key}>{size} · {color}
                    <input type="number" min="0" step="1" value={form.stock?.[key] ?? 0} onChange={e => setForm(current => ({ ...current, stock: { ...(current.stock || {}), [key]: e.target.value === '' ? 0 : Math.max(0, Number(e.target.value)) } }))} />
                  </label>
                }))}
              </div>
              <small className="admin-muted">Ноль означает «нет в наличии».</small>
            </div>}
            <div className="admin-field admin-wide">
              <span className="admin-label">ФОТО ТОВАРА</span>
              <label className="admin-upload">
                <ImagePlus size={20} />
                <span>{photo ? photo.name : 'Выбрать изображение (JPG, PNG, WebP)'}</span>
                <input type="file" accept="image/png,image/jpeg,image/webp" onChange={e => {
                  const file = e.target.files?.[0] ?? null
                  setPhoto(file)
                  if (file) setPreview(URL.createObjectURL(file))
                }} />
              </label>
              {preview && <img className="admin-preview" src={preview} alt="Предпросмотр товара" />}
            </div>
            <label className="admin-checkbox"><input type="checkbox" checked={form.active} onChange={e => setForm({ ...form, active: e.target.checked })} /> Показывать товар в каталоге</label>
          </div>

          <div className="admin-form-actions">
            <button className="admin-primary" type="submit" disabled={saving}><Save size={16} /> {saving ? 'СОХРАНЕНИЕ...' : editingId ? 'СОХРАНИТЬ ИЗМЕНЕНИЯ' : 'ДОБАВИТЬ ТОВАР'}</button>
            {!editingId && <button className="admin-quiet" type="button" onClick={resetForm}>ОЧИСТИТЬ</button>}
          </div>
        </form>

        {message && <p className={message.startsWith('Ошибка') || message.startsWith('Не удалось') ? 'admin-error admin-message' : 'admin-success admin-message'}>{message}</p>}

        <section className="admin-list-section">
          <div className="admin-list-heading"><div><span className="admin-kicker">STORE INVENTORY</span><h2>ВСЕ ТОВАРЫ</h2></div><button className="admin-quiet" onClick={loadProducts}>ОБНОВИТЬ</button></div>
          <div className="admin-stock-alerts">
            <div className="admin-stock-alert-heading">
              <div><span className="admin-kicker">STOCK CONTROL</span><h3>КОНТРОЛЬ ОСТАТКОВ</h3></div>
              <div className="admin-stock-alert-counts">
                <span className="admin-stock-out">{outOfStockCount} НЕТ В НАЛИЧИИ</span>
                <span className="admin-stock-low">{lowStockCount} МАЛО ОСТАЛОСЬ</span>
              </div>
            </div>
            {stockAlerts.length === 0
              ? <p className="admin-muted">Критичных остатков нет. Порог предупреждения — 3 шт.</p>
              : <div className="admin-stock-alert-list">
                {stockAlerts.map((item, index) => <div className="admin-stock-alert-row" key={item.productId + '-' + index}>
                  <span>{item.productName}<small>{item.variant}</small></span>
                  <strong className={item.quantity === 0 ? 'is-out' : 'is-low'}>{item.unconfigured ? 'НЕ НАСТРОЕНО' : item.quantity === 0 ? 'НЕТ В НАЛИЧИИ' : item.quantity + ' шт.'}</strong>
                  <button type="button" className="admin-quiet" onClick={() => { const product = products.find(row => row.id === item.productId); if (product) editProduct(product) }}>ИЗМЕНИТЬ</button>
                </div>)}
              </div>}
          </div>
          {loading ? <p className="admin-muted">ЗАГРУЗКА ТОВАРОВ...</p> : products.length === 0 ? <p className="admin-muted">В базе пока нет товаров. Добавь первый товар через форму выше.</p> : (
            <div className="admin-product-list">
              {products.map(product => (
                <article className="admin-product-row" key={product.id}>
                  <div className="admin-product-photo">{product.image ? <img src={product.image} alt="" /> : <ImagePlus size={20} />}</div>
                  <div className="admin-product-data"><span>{product.category} · {product.active ? 'В КАТАЛОГЕ' : 'СКРЫТ'}</span><h3>{product.name}</h3><strong>{money(Number(product.price))}</strong></div>
                  <div className="admin-row-actions">
                    <button className="admin-quiet" onClick={() => toggleActive(product)}>{product.active ? 'СКРЫТЬ' : 'ПОКАЗАТЬ'}</button>
                    <button className="admin-icon-action" aria-label="Редактировать" onClick={() => editProduct(product)}><Pencil size={16} /></button>
                    <button className="admin-icon-action danger" aria-label="Удалить" onClick={() => deleteProduct(product)}><Trash2 size={16} /></button>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
        <section id="admin-promos" className="admin-list-section promo-admin-section">
          <div className="admin-list-heading">
            <div><span className="admin-kicker">DISCOUNT MANAGEMENT</span><h2>ПРОМОКОДЫ ({promoCodes.length})</h2></div>
            <button className="admin-quiet" type="button" onClick={loadPromoCodes}>ОБНОВИТЬ</button>
          </div>
          <form className="admin-form promo-admin-form" onSubmit={createPromoCode}>
            <div className="admin-form-grid">
              <label className="admin-field">КОД<input value={promoCode} onChange={e => setPromoCode(e.target.value.toUpperCase())} placeholder="ALASKA10" maxLength={40} required /></label>
              <label className="admin-field">ТИП СКИДКИ<select value={promoType} onChange={e => setPromoType(e.target.value as 'percent' | 'fixed')}><option value="percent">Процент (%)</option><option value="fixed">Сумма (₽)</option></select></label>
              <label className="admin-field">РАЗМЕР СКИДКИ<input type="number" min="1" max={promoType === 'percent' ? 100 : undefined} step="1" value={promoValue} onChange={e => setPromoValue(e.target.value)} required /></label>
              <label className="admin-field">МИНИМАЛЬНЫЙ ЗАКАЗ, ₽<input type="number" min="0" step="1" value={promoMinOrder} onChange={e => setPromoMinOrder(e.target.value)} /></label>
              <label className="admin-field">ЛИМИТ ИСПОЛЬЗОВАНИЙ<input type="number" min="1" step="1" value={promoMaxUses} onChange={e => setPromoMaxUses(e.target.value)} placeholder="Без лимита" /></label>
              <label className="admin-field">ДЕЙСТВУЕТ ДО<input type="datetime-local" value={promoExpires} onChange={e => setPromoExpires(e.target.value)} /></label>
              <label className="admin-field admin-wide"><span className="admin-label">ТОЛЬКО ДЛЯ ALASKA VIP</span><input type="checkbox" checked={promoPremiumOnly} onChange={e => setPromoPremiumOnly(e.target.checked)} /></label>
            </div>
            <div className="admin-form-actions"><button className="admin-primary" type="submit" disabled={promoSaving}>{promoSaving ? 'СОЗДАНИЕ...' : 'СОЗДАТЬ ПРОМОКОД'}</button></div>
          </form>
          {promoCodes.length === 0 ? <p className="admin-muted">Промокодов пока нет. Создай первый выше.</p> : <div className="admin-product-list">
            {promoCodes.map(promo => <article className="admin-product-row" key={promo.id}>
              <div className="admin-product-data">
                <span>{promo.active ? 'АКТИВЕН' : 'ОТКЛЮЧЁН'} · {promo.premium_only ? 'ALASKA VIP' : 'ДЛЯ ВСЕХ'} · {promo.discount_type === 'percent' ? 'ПРОЦЕНТНАЯ СКИДКА' : 'СКИДКА В РУБЛЯХ'}</span>
                <h3>{promo.code}</h3>
                <strong>{promo.discount_type === 'percent' ? `${promo.discount_value}%` : money(Number(promo.discount_value))}</strong>
                <span>Использовано: {promo.usage_count}{promo.max_uses ? ` / ${promo.max_uses}` : ' · без лимита'} · Минимум: {money(Number(promo.min_order || 0))}</span>
              </div>
              <div className="admin-row-actions">
                <button className="admin-quiet" type="button" onClick={() => togglePromoCode(promo)}>{promo.active ? 'ОТКЛЮЧИТЬ' : 'ВКЛЮЧИТЬ'}</button>
                <button className="admin-icon-action danger" type="button" aria-label="Удалить промокод" onClick={() => deletePromoCode(promo)}><Trash2 size={16} /></button>
              </div>
            </article>)}
          </div>}
        </section>
        <section id="admin-restock" className="admin-list-section">
          <div className="admin-list-heading"><div><span className="admin-kicker">RESTOCK NOTIFICATIONS</span><h2>ЗАЯВКИ НА ПОСТУПЛЕНИЕ ({restockRequests.length})</h2></div><button className="admin-quiet" type="button" onClick={loadRestockRequests} disabled={restockLoading}>{restockLoading ? 'ЗАГРУЗКА...' : 'ОБНОВИТЬ'}</button></div>
          {restockLoading ? <p className="admin-muted">ЗАГРУЗКА ЗАЯВОК...</p> : restockRequests.length === 0 ? <p className="admin-muted">Заявок пока нет.</p> : <div className="admin-product-list">{restockRequests.map(request => <article className="admin-product-row" key={request.id}><div className="admin-product-data"><span>{request.status === 'waiting' ? 'ОЖИДАЕТ' : request.status === 'contacted' ? 'КЛИЕНТУ СООБЩИЛИ' : request.status === 'fulfilled' ? 'ПОСТУПИЛО' : 'ЗАКРЫТА'} · {new Date(request.created_at).toLocaleDateString('ru-RU')}</span><h3>{request.product_name}</h3><strong>{request.size} · {request.color}</strong><span>{request.email || 'Email не указан'}</span></div><div className="admin-row-actions"><button className="admin-quiet" type="button" onClick={() => updateRestockStatus(request, request.status === 'waiting' ? 'contacted' : 'waiting')}>{request.status === 'waiting' ? 'СВЯЗАЛИСЬ' : 'В ОЖИДАНИЕ'}</button><button className="admin-quiet" type="button" onClick={() => updateRestockStatus(request, 'fulfilled')}>ПОСТУПИЛО</button></div></article>)}</div>}
        </section>
        <section id="admin-orders" className="admin-list-section admin-orders-section">
          <div className="admin-list-heading">
            <div><span className="admin-kicker">CUSTOMER REQUESTS</span><h2>ЗАКАЗЫ ({orders.length})</h2></div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
              <button className="admin-quiet" type="button" onClick={exportOrdersCsv} disabled={filteredOrders.length === 0}>СКАЧАТЬ CSV ({filteredOrders.length})</button>
              <button className="admin-quiet" type="button" onClick={loadOrders} disabled={ordersLoading}>{ordersLoading ? 'ЗАГРУЗКА...' : 'ОБНОВИТЬ'}</button>
            </div>
          </div>
          <div className="admin-order-filters">
            <input aria-label="Поиск заказов" value={orderSearch} onChange={event => setOrderSearch(event.target.value)} placeholder="Поиск по номеру, имени, телефону или городу" />
            <select aria-label="Фильтр по статусу" value={orderStatusFilter} onChange={event => setOrderStatusFilter(event.target.value)}>
              {['Все', 'Новый', 'Подтверждён', 'В обработке', 'Отправлен', 'Завершён', 'Отменён'].map(status => <option key={status}>{status}</option>)}
            </select>
            <span>{filteredOrders.length} из {orders.length}</span>
          </div>
          {ordersLoading ? <p className="admin-muted">ЗАГРУЗКА ЗАКАЗОВ...</p> : orders.length === 0 ? <p className="admin-muted">Пока нет оформленных заказов.</p> : filteredOrders.length === 0 ? <p className="admin-muted">По этому запросу заказов не найдено.</p> : (
            <div className="admin-order-list">
              {filteredOrders.map(order => (
                <article className="admin-order-card" key={order.id}>
                  <div className="admin-order-top">
                    <div><span className="admin-kicker">{order.order_number}</span><h3>{order.customer_name}</h3><p>{new Date(order.created_at).toLocaleString('ru-RU')}</p></div>
                    <strong>{money(Number(order.total))}</strong>
                  </div>
                  <div className="admin-order-contact">
                    <span>Телефон: <a href={`tel:${order.phone}`}>{order.phone}</a></span>
                    <span>Служба доставки: {order.delivery_method || 'не выбрана'}</span>
                    <span>Адрес / пункт выдачи: {order.city}, {order.address}</span>
                    {order.comment && <span>Комментарий: {order.comment}</span>}
                  </div>
                  <div className="admin-order-items">
                    {(Array.isArray(order.items) ? order.items : []).map((item: any, index: number) => (
                      <div key={index}>{item.name} · {item.size} · {item.color} × {item.quantity} — {money(Number(item.line_total))}</div>
                    ))}
                  </div>
                  <label className="admin-order-status">СТАТУС ЗАКАЗА
                    <select value={order.status} onChange={event => updateOrderStatus(order.id, event.target.value)}>
                      {['Новый', 'Подтверждён', 'В обработке', 'Отправлен', 'Завершён', 'Отменён'].map(status => <option key={status}>{status}</option>)}
                    </select>
                  </label>
                  <div className="admin-order-status">
                    <label>СТАТУС ДОСТАВКИ
                      <select value={order.delivery_status || 'Ожидает отправки'} onChange={event => setOrders(current => current.map(item => item.id === order.id ? { ...item, delivery_status: event.target.value } : item))}>
                        {['Ожидает отправки', 'Передан перевозчику', 'В пути', 'Прибыл в пункт выдачи', 'Доставлен', 'Проблема с доставкой'].map(status => <option key={status}>{status}</option>)}
                      </select>
                    </label>
                    <label>ТРЕК-НОМЕР
                      <input value={order.tracking_number || ''} onChange={event => setOrders(current => current.map(item => item.id === order.id ? { ...item, tracking_number: event.target.value } : item))} placeholder="Введите трек-номер" />
                    </label>
                    <label>ССЫЛКА ДЛЯ ОТСЛЕЖИВАНИЯ
                      <input type="url" value={order.tracking_url || ''} onChange={event => setOrders(current => current.map(item => item.id === order.id ? { ...item, tracking_url: event.target.value } : item))} placeholder="https://..." />
                    </label>
                    <button className="admin-primary" type="button" onClick={() => void updateOrderDelivery(order)}>СОХРАНИТЬ ДОСТАВКУ</button>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
        <section id="admin-customers" className="admin-list-section admin-customers-section">
          <div className="admin-list-heading"><div><span className="admin-kicker">CUSTOMER DATABASE</span><h2>КЛИЕНТЫ ({customers.length})</h2></div></div>
          <div className="admin-customer-summary">
            <article><span>ПОКУПАТЕЛИ</span><strong>{customers.length}</strong></article>
            <article><span>ЗАВЕРШЁННЫЕ ЗАКАЗЫ</span><strong>{completedOrders.length}</strong></article>
            <article><span>СУММА ПОКУПОК</span><strong>{money(revenue)}</strong></article>
          </div>
          <div className="admin-order-filters">
            <input aria-label="Поиск клиентов" value={customerSearch} onChange={event => setCustomerSearch(event.target.value)} placeholder="Поиск по имени, телефону или городу" />
            <span>{filteredCustomers.length} из {customers.length}</span>
          </div>
          {ordersLoading ? <p className="admin-muted">ЗАГРУЗКА ДАННЫХ КЛИЕНТОВ...</p> : customers.length === 0 ? <p className="admin-muted">Покупатели появятся здесь после оформления заказов.</p> : filteredCustomers.length === 0 ? <p className="admin-muted">Клиенты не найдены.</p> : (
            <div className="admin-customer-list">
              {filteredCustomers.map((customer: any) => {
                const successfulOrders = customer.orders.filter((order: any) => order.status === 'Завершён')
                const activeOrders = customer.orders.filter((order: any) => !['Завершён', 'Отменён'].includes(order.status))
                return (
                  <article className="admin-customer-card" key={customer.key}>
                    <div className="admin-customer-main">
                      <div><span className="admin-kicker">{customer.city || 'ГОРОД НЕ УКАЗАН'}</span><h3>{customer.name}</h3>
                        {customer.phone ? <a href={`tel:${customer.phone}`}>{customer.phone}</a> : <span className="admin-muted">Телефон не указан</span>}
                      </div>
                      <strong>{money(customer.spent)}</strong>
                    </div>
                    <div className="admin-customer-meta">
                      <span>Всего заказов: <b>{customer.orders.length}</b></span>
                      <span>Завершено: <b>{successfulOrders.length}</b></span>
                      <span>Активных: <b>{activeOrders.length}</b></span>
                      <span>Последний заказ: <b>{new Date(customer.lastOrderAt).toLocaleDateString('ru-RU')}</b></span>
                    </div>
                    {customer.user_id ? (() => {
                      const profile = customerProfiles[customer.user_id] || { note: '', discount_percent: 0, is_blocked: false, premium_until: '', premium_cashback_percent: 5, weekly_discount_percent: 10 }
                      const update = (key: string, value: any) => setCustomerProfiles(current => ({ ...current, [customer.user_id]: { ...profile, [key]: value } }))
                      return <div className="admin-customer-controls">
                        <span className="admin-kicker">CRM / ALASKA VIP</span>
                        <label>Заметка администратора<textarea value={profile.note || ''} maxLength={1000} onChange={e => update('note', e.target.value)} placeholder="Заметка о клиенте..." /></label>
                        <div className="admin-customer-control-grid">
                          <label>Индивидуальная скидка, %<input type="number" min="0" max="100" value={profile.discount_percent ?? 0} onChange={e => update('discount_percent', e.target.value)} /></label>
                          <label>Premium действует до<input type="datetime-local" value={profile.premium_until ? new Date(profile.premium_until).toISOString().slice(0,16) : ''} onChange={e => update('premium_until', e.target.value)} /></label>
                          <label>Кешбэк Premium, %<input type="number" min="0" max="100" step="0.5" value={profile.premium_cashback_percent ?? 5} onChange={e => update('premium_cashback_percent', e.target.value)} /></label>
                          <label>Еженедельная скидка, %<input type="number" min="0" max="100" step="0.5" value={profile.weekly_discount_percent ?? 10} onChange={e => update('weekly_discount_percent', e.target.value)} /></label>
                        </div>
                        <label className="admin-customer-block"><input type="checkbox" checked={Boolean(profile.is_blocked)} onChange={e => update('is_blocked', e.target.checked)} /> Пометить аккаунт как заблокированный</label>
                        <button className="admin-quiet" type="button" onClick={() => void saveCustomerProfile(customer.user_id, profile)}>СОХРАНИТЬ CRM / VIP</button>
                      </div>
                    })() : <p className="admin-muted">Клиент не вошёл в аккаунт — персональные настройки доступны после привязки заказа к аккаунту.</p>}
                    <details className="admin-customer-history">
                      <summary>ИСТОРИЯ ЗАКАЗОВ ({customer.orders.length})</summary>
                      {customer.orders.map((order: any) => (
                        <div className="admin-customer-history-row" key={order.id}>
                          <span>{order.order_number} · {new Date(order.created_at).toLocaleDateString('ru-RU')}</span>
                          <span>{order.status}</span><b>{money(Number(order.total || 0))}</b>
                        </div>
                      ))}
                    </details>
                  </article>
                )
              })}
            </div>
          )}
        </section>
        <ReviewModeration products={products} onMessage={setMessage} />
        <a className="admin-back-bottom" href={window.location.pathname + window.location.search}><ArrowLeft size={15} /> ВЕРНУТЬСЯ В МАГАЗИН</a>
      </section>
    </main>
  )
}
