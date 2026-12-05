
import { useEffect, useMemo, useRef, useState } from 'react'
import AdminPanel from './AdminPanel'
import LegalPages from './LegalPages'
import ProductReviews from './ProductReviews'
import { supabase } from './lib/supabase'
import {
  ArrowRight, Search, ShoppingBag, Heart, Menu, X,
  Plus, Minus, SlidersHorizontal, Check,
} from 'lucide-react'

type Product = {
  id: string
  name: string
  category: string
  price: number
  oldPrice?: number
  image: string
  tag?: string
  description: string
  sizes: string[]
  colors: string[]
  createdAt?: string
  premiumOnly?: boolean
  stockTracking?: boolean
  stock?: Record<string, number>
}

type CartItem = {
  key: string
  productId: string
  size: string
  color: string
  quantity: number
}

const categories = ['Футболки', 'Худи', 'Брюки', 'Верхняя одежда', 'Аксессуары']
const money = (price: number) => new Intl.NumberFormat('ru-RU').format(price) + ' ₽'

function Storefront() {
  const [category, setCategory] = useState('Все')
  const [search, setSearch] = useState('')
  const [sortOrder, setSortOrder] = useState<'newest' | 'price-asc' | 'price-desc' | 'name'>('newest')
  const [products, setProducts] = useState<Product[]>([])
  const [productsLoading, setProductsLoading] = useState(true)
  const [productsError, setProductsError] = useState('')
  const [favorites, setFavorites] = useState<string[]>(() => {
    try {
      const saved = window.localStorage.getItem('alaska-store-favorites')
      return saved ? JSON.parse(saved) as string[] : []
    } catch { return [] }
  })
  const [showFavorites, setShowFavorites] = useState(false)
  const [cart, setCart] = useState<CartItem[]>(() => {
    try {
      const saved = window.localStorage.getItem('alaska-store-cart')
      return saved ? JSON.parse(saved) as CartItem[] : []
    } catch {
      return []
    }
  })
  const [cartOpen, setCartOpen] = useState(false)
  const [mobileMenu, setMobileMenu] = useState(false)
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null)
  const [selectedSize, setSelectedSize] = useState('M')
  const [selectedColor, setSelectedColor] = useState('Чёрный')
  const [addedMessage, setAddedMessage] = useState(false)
  const [checkoutOpen, setCheckoutOpen] = useState(false)
  const [orderPlaced, setOrderPlaced] = useState('')
  const [orderSubmitting, setOrderSubmitting] = useState(false)
  const [orderError, setOrderError] = useState('')
  const [promoInput, setPromoInput] = useState('')
  const [promoApplied, setPromoApplied] = useState<any>(null)
  const [promoMessage, setPromoMessage] = useState('')
  const [promoLoading, setPromoLoading] = useState(false)
  const [customer, setCustomer] = useState({
    name: '', phone: '', city: '', address: '', deliveryMethod: 'СДЭК', comment: '',
  })

  const [accountOpen, setAccountOpen] = useState(false)
  const [accountMode, setAccountMode] = useState<'login' | 'signup'>('login')
  const [accountEmail, setAccountEmail] = useState('')
  const [accountPassword, setAccountPassword] = useState('')
  const [accountUser, setAccountUser] = useState<any>(null)
  const [accountOrders, setAccountOrders] = useState<any[]>([])
  const [accountMessage, setAccountMessage] = useState('')
  const [accountLoading, setAccountLoading] = useState(false)
  const [accountStatusNotice, setAccountStatusNotice] = useState('')
  const [profileName, setProfileName] = useState('')
  const [profilePhone, setProfilePhone] = useState('')
  const [profileSaving, setProfileSaving] = useState(false)
  const [profileMessage, setProfileMessage] = useState('')
  const [loyaltyPoints, setLoyaltyPoints] = useState<number | null>(null)
  const [loyaltyHistory, setLoyaltyHistory] = useState<any[]>([])
  const [lifetimeSpend, setLifetimeSpend] = useState(0)
  const [birthday, setBirthday] = useState('')
  const [waitlistLoading, setWaitlistLoading] = useState(false)
  const [waitlistMessage, setWaitlistMessage] = useState('')
  const [customerProfile, setCustomerProfile] = useState<any>(null)
  const isPremium = Boolean(customerProfile?.premium_until && new Date(customerProfile.premium_until).getTime() > Date.now() && !customerProfile?.is_blocked)
  const accountOrdersRef = useRef<any[]>([])

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      const user = data.session?.user ?? null
      if (user && user.id !== '6fdb13ff-41ae-4737-a109-357b7f38c993') setAccountUser(user)
    })
    const { data } = supabase.auth.onAuthStateChange((_event, session) => {
      const user = session?.user ?? null
      setAccountUser(user && user.id !== '6fdb13ff-41ae-4737-a109-357b7f38c993' ? user : null)
    })
    return () => data.subscription.unsubscribe()
  }, [])

  useEffect(() => {
    setProfileName(accountUser?.user_metadata?.full_name || '')
    setProfilePhone(accountUser?.user_metadata?.phone || '')
    setBirthday(accountUser?.user_metadata?.birthday || '')
    setProfileMessage('')
    setLoyaltyPoints(null)
    setCustomerProfile(null)
    if (!accountUser?.id) return
    let alive = true
    supabase.from('customer_loyalty').select('points, lifetime_spend').eq('user_id', accountUser.id).maybeSingle().then(({ data, error }) => {
      if (alive && !error) { setLoyaltyPoints(Number(data?.points ?? 0)); setLifetimeSpend(Number(data?.lifetime_spend ?? 0)) }
    })
    supabase.from('loyalty_transactions').select('id, points_change, description, created_at').eq('user_id', accountUser.id).order('created_at', { ascending: false }).limit(8).then(({ data, error }) => {
      if (alive && !error) setLoyaltyHistory(data ?? [])
    })
    supabase.from('customer_profiles').select('premium_until, premium_cashback_percent, weekly_discount_percent, discount_percent, is_blocked').eq('user_id', accountUser.id).maybeSingle().then(({ data, error }) => {
      if (alive && !error) setCustomerProfile(data ?? null)
    })
    return () => { alive = false }
  }, [accountUser?.id])

  useEffect(() => {
    if (!accountUser) return
    setCustomer(current => ({
      ...current,
      name: current.name || accountUser.user_metadata?.full_name || '',
      phone: current.phone || accountUser.user_metadata?.phone || '',
    }))
  }, [accountUser?.id])

  const loadCustomerOrders = async (silent = false) => {
    if (!accountUser) return
    if (!silent) setAccountLoading(true)
    if (!silent) setAccountMessage('')
    const { data, error } = await supabase.from('orders')
      .select('id, order_number, items, total, status, delivery_status, tracking_number, tracking_url, created_at')
      .eq('user_id', accountUser.id).order('created_at', { ascending: false })

    if (error) {
      if (!silent) setAccountMessage('Не удалось загрузить заказы: ' + error.message)
    } else {
      const nextOrders = data ?? []
      const previousOrders = accountOrdersRef.current
      const previousStatuses = new Map(previousOrders.map(order => [order.id, JSON.stringify({
        status: order.status,
        delivery_status: order.delivery_status,
        tracking_number: order.tracking_number,
      })]))
      const changedOrder = nextOrders.find(order =>
        previousStatuses.has(order.id) && previousStatuses.get(order.id) !== JSON.stringify({
          status: order.status,
          delivery_status: order.delivery_status,
          tracking_number: order.tracking_number,
        })
      )

      if (changedOrder) {
        setAccountStatusNotice(
          `Заказ ${changedOrder.order_number}: обновление — ${changedOrder.status}; доставка: ${changedOrder.delivery_status || 'Ожидает отправки'}${changedOrder.tracking_number ? '; трек-номер: ' + changedOrder.tracking_number : ''}`
        )
      }

      accountOrdersRef.current = nextOrders
      setAccountOrders(nextOrders)
      const [{ data: loyaltyData }, { data: historyData }] = await Promise.all([
        supabase.from('customer_loyalty').select('points, lifetime_spend').eq('user_id', accountUser.id).maybeSingle(),
        supabase.from('loyalty_transactions').select('id, points_change, description, created_at').eq('user_id', accountUser.id).order('created_at', { ascending: false }).limit(8),
      ])
      setLoyaltyPoints(Number(loyaltyData?.points ?? 0))
      setLifetimeSpend(Number(loyaltyData?.lifetime_spend ?? 0))
      setLoyaltyHistory(historyData ?? [])
    }
    if (!silent) setAccountLoading(false)
  }

  useEffect(() => {
    accountOrdersRef.current = []
    setAccountOrders([])
    setAccountStatusNotice('')
    if (!accountUser) return

    void loadCustomerOrders()
    const refreshOrders = () => { void loadCustomerOrders(true) }
    const intervalId = window.setInterval(refreshOrders, 15000)
    window.addEventListener('focus', refreshOrders)

    return () => {
      window.clearInterval(intervalId)
      window.removeEventListener('focus', refreshOrders)
    }
  }, [accountUser?.id])

  const updateCart = (updater: (current: CartItem[]) => CartItem[]) => {
    setCart(current => {
      const next = updater(current)
      try { window.localStorage.setItem('alaska-store-cart', JSON.stringify(next)) }
      catch (error) { console.warn('Could not persist ALASKA cart:', error) }
      return next
    })
  }

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem('alaska-store-cart')
      if (saved) {
        const parsed = JSON.parse(saved)
        if (Array.isArray(parsed)) setCart(current => current.length ? current : parsed)
      }
    } catch (error) { console.warn('Could not restore ALASKA cart:', error) }
  }, [])

  useEffect(() => {
    let mounted = true
    const loadProducts = async () => {
      setProductsLoading(true)
      setProductsError('')
      const { data, error } = await supabase
        .from('products')
        .select('*')
        .order('created_at', { ascending: false })

      if (!mounted) return
      if (error) {
        console.error('ALASKA catalog load failed:', error)
        setProductsError('Не удалось загрузить товары. Обнови страницу чуть позже.')
        setProducts([])
        setProductsLoading(false)
        return
      }

      // Prefer active products. If none are marked active (legacy database rows),
      // show the catalog instead of leaving the storefront empty.
      const allRows = data ?? []
      const activeRows = allRows.filter((row: any) => row.active !== false)
      const visibleRows = activeRows.length > 0 ? activeRows : allRows
      const mapped: Product[] = visibleRows.map((row: any) => ({
        id: String(row.id),
        name: row.name || 'Товар ALASKA',
        category: String(row.category || '').trim(),
        price: Number(row.price || 0),
        oldPrice: row.old_price == null ? undefined : Number(row.old_price),
        image: row.image || '',
        tag: row.tag || undefined,
        description: row.description || '',
        sizes: Array.isArray(row.sizes) && row.sizes.length ? row.sizes : ['ONE SIZE'],
        colors: Array.isArray(row.colors) && row.colors.length ? row.colors : ['Универсальный'],
        createdAt: row.created_at || undefined,
        premiumOnly: Boolean(row.premium_only),
        stockTracking: Boolean(row.stock_tracking),
        stock: row.stock && typeof row.stock === 'object' ? row.stock : {},
      }))
      setProducts(mapped)
      setProductsLoading(false)
    }
    void loadProducts()
    return () => { mounted = false }
  }, [])

  useEffect(() => {
    try { window.localStorage.setItem('alaska-store-favorites', JSON.stringify(favorites)) }
    catch (error) { console.warn('Could not persist ALASKA favorites:', error) }
  }, [favorites])

  const filteredProducts = useMemo(() => products.filter(product => {
    if (product.premiumOnly && !isPremium) return false
    const matchesCategory = category === 'Все' || product.category.trim().toLocaleLowerCase('ru') === category.trim().toLocaleLowerCase('ru')
    const matchesSearch = product.name.toLowerCase().includes(search.toLowerCase())
    const matchesFavorites = !showFavorites || favorites.includes(product.id)
    return matchesCategory && matchesSearch && matchesFavorites
  }), [products, category, search, showFavorites, favorites, isPremium])

  const sortedProducts = useMemo(() => [...filteredProducts].sort((a, b) => {
    if (sortOrder === 'price-asc') return a.price - b.price
    if (sortOrder === 'price-desc') return b.price - a.price
    if (sortOrder === 'name') return a.name.localeCompare(b.name, 'ru')
    return (b.createdAt || '').localeCompare(a.createdAt || '')
  }), [filteredProducts, sortOrder])

  const featuredProducts = products.filter(product => !product.premiumOnly || isPremium).slice(0, 4)

  const stockFor = (product: Product, size: string, color: string) => product.stockTracking ? Math.max(0, Number(product.stock?.[size + '|||' + color] ?? 0)) : null

  const cartProducts = cart.flatMap(item => {
    const product = products.find(product => product.id === item.productId)
    return product && (!product.premiumOnly || isPremium) ? [{ ...item, product }] : []
  })

  const subtotal = cartProducts.reduce(
    (sum, item) => sum + item.product.price * item.quantity, 0,
  )
  const promoDiscount = promoApplied
    ? promoApplied.discount_type === 'percent'
      ? Math.min(subtotal, Math.round(subtotal * Number(promoApplied.discount_value) / 100))
      : Math.min(subtotal, Number(promoApplied.discount_value))
    : 0
  const personalDiscount = !promoApplied && accountUser
    ? Math.min(subtotal, Math.round(subtotal * Number(customerProfile?.discount_percent || 0) / 100))
    : 0
  const birthdayActive = Boolean(accountUser && birthday && new Date(birthday + 'T12:00:00').getMonth() === new Date().getMonth() && new Date(birthday + 'T12:00:00').getDate() === new Date().getDate())
  const birthdayDiscount = !promoApplied && birthdayActive ? Math.round(subtotal * 5 / 100) : 0
  const discount = Math.max(promoDiscount, personalDiscount, birthdayDiscount)
  const loyaltyTier = lifetimeSpend >= 100000 ? 'GOLD' : lifetimeSpend >= 30000 ? 'SILVER' : 'START'
  const loyaltyNext = loyaltyTier === 'START' ? 30000 : loyaltyTier === 'SILVER' ? 100000 : null
  const loyaltyProgress = loyaltyTier === 'START' ? Math.min(100, lifetimeSpend / 30000 * 100) : loyaltyTier === 'SILVER' ? Math.min(100, Math.max(0, lifetimeSpend - 30000) / 70000 * 100) : 100
  const total = Math.max(0, subtotal - discount)
  const cartCount = cart.reduce((sum, item) => sum + item.quantity, 0)

  const scrollToCatalog = () => {
    document.getElementById('catalog')?.scrollIntoView({ behavior: 'smooth' })
    setMobileMenu(false)
  }

  const applyPromo = async () => {
    const code = promoInput.trim().toUpperCase()
    if (!code) { setPromoMessage('Введи промокод.'); return }
    setPromoLoading(true)
    setPromoMessage('')
    const { data, error } = await supabase.from('promo_codes')
      .select('code, discount_type, discount_value, min_order, max_uses, usage_count, starts_at, expires_at, active, premium_only')
      .eq('code', code).eq('active', true).maybeSingle()
    setPromoLoading(false)
    if (error || !data) { setPromoApplied(null); setPromoMessage('Промокод не найден или отключён.'); return }
    if (data.premium_only && !isPremium) { setPromoApplied(null); setPromoMessage('Этот промокод доступен только участникам ALASKA VIP.'); return }
    if (data.starts_at && new Date(data.starts_at).getTime() > Date.now()) {
      setPromoApplied(null); setPromoMessage('Промокод ещё не начал действовать.'); return
    }
    if (data.expires_at && new Date(data.expires_at).getTime() <= Date.now()) {
      setPromoApplied(null); setPromoMessage('Срок действия промокода истёк.'); return
    }
    if (data.max_uses != null && Number(data.usage_count) >= Number(data.max_uses)) {
      setPromoApplied(null); setPromoMessage('Лимит использований промокода исчерпан.'); return
    }
    if (subtotal < Number(data.min_order || 0)) {
      setPromoApplied(null); setPromoMessage(`Минимальная сумма заказа для кода — ${money(Number(data.min_order))}.`); return
    }
    setPromoApplied(data)
    setPromoMessage('Промокод применён.')
  }

  const clearPromo = () => {
    setPromoApplied(null)
    setPromoInput('')
    setPromoMessage('')
  }

  const toggleFavorite = (id: string) => {
    setFavorites(current => current.includes(id)
      ? current.filter(item => item !== id)
      : [...current, id])
  }

  const openProduct = (product: Product) => {
    setSelectedProduct(product)
    setSelectedSize(product.sizes[0])
    setSelectedColor(product.colors[0])
    setAddedMessage(false)
  }

  const addToCart = () => {
    if (!selectedProduct) return
    if (selectedProduct.premiumOnly && !isPremium) { setAddedMessage(false); setAccountMessage('Этот товар доступен только участникам ALASKA VIP.'); setAccountOpen(true); setSelectedProduct(null); return }

    const available = stockFor(selectedProduct, selectedSize, selectedColor)
    const existingQuantity = cart.find(item => item.productId === selectedProduct.id && item.size === selectedSize && item.color === selectedColor)?.quantity || 0
    if (available !== null && existingQuantity >= available) { setAddedMessage(false); return }
    const key = `${selectedProduct.id}-${selectedSize}-${selectedColor}`

    updateCart(current => {
      const existing = current.find(item => item.key === key)

      if (existing) {
        return current.map(item => item.key === key
          ? { ...item, quantity: item.quantity + 1 }
          : item)
      }

      return [...current, {
        key,
        productId: selectedProduct.id,
        size: selectedSize,
        color: selectedColor,
        quantity: 1,
      }]
    })

    setAddedMessage(true)
  }

  const changeQuantity = (key: string, amount: number) => {
    updateCart(current => current.map(item => {
      if (item.key !== key) return item
      const product = products.find(entry => entry.id === item.productId)
      const available = product ? stockFor(product, item.size, item.color) : null
      return { ...item, quantity: available === null ? item.quantity + amount : Math.min(item.quantity + amount, available) }
    }).filter(item => item.quantity > 0))
  }

  const removeFromCart = (key: string) => {
    updateCart(current => current.filter(item => item.key !== key))
  }

  return (
    <main>
      {accountStatusNotice && (
        <div
          role="status"
          style={{
            position: 'fixed', zIndex: 1000, top: 16, left: '50%',
            transform: 'translateX(-50%)', width: 'min(92vw, 520px)',
            padding: '14px 18px', border: '1px solid #8bdc65',
            borderRadius: 12, background: '#111', color: '#f5f5f5',
            boxShadow: '0 12px 40px rgba(0,0,0,.4)', fontSize: 13,
          }}
        >
          <strong style={{ color: '#8bdc65', display: 'block', marginBottom: 5 }}>ALASKA STORE / ОБНОВЛЕНИЕ ЗАКАЗА</strong>
          {accountStatusNotice}
          <button
            onClick={() => setAccountStatusNotice('')}
            aria-label="Закрыть уведомление"
            style={{ float: 'right', marginLeft: 12, color: '#aaa', background: 'transparent', border: 0, cursor: 'pointer' }}
          >×</button>
        </div>
      )}
      <div className="announcement">
        <span>ALASKA STORE / МАГАЗИН ОДЕЖДЫ</span>
        <span>ДОСТАВКА ПО ВСЕЙ РОССИИ</span>
        <span>НОВЫЕ ПОСТУПЛЕНИЯ</span>
      </div>

      <header className="header">
        <button
          className="icon-button mobile-only"
          onClick={() => setMobileMenu(!mobileMenu)}
          aria-label="Меню"
        >
          {mobileMenu ? <X /> : <Menu />}
        </button>

        <a href="#home" className="logo">ALASKA<span>®</span></a>

        <nav className="desktop-nav">
          <a href="#catalog">КАТАЛОГ</a>
          <a href="#faq">FAQ</a>
          <a href="https://t.me/alaskacom" target="_blank" rel="noreferrer">ПОДДЕРЖКА</a>
        </nav>

        <div className="header-actions">
          <button className="account-trigger" onClick={() => setAccountOpen(true)}>{accountUser ? 'КАБИНЕТ' : 'АККАУНТ'}</button>
          <label className="search-box">
            <Search size={17} />
            <input
              placeholder="Поиск"
              value={search}
              onChange={event => {
                setSearch(event.target.value)
                scrollToCatalog()
              }}
            />
          </label>

          <button
            className="icon-button"
            onClick={() => setCartOpen(true)}
            aria-label="Корзина"
          >
            <ShoppingBag />
            <span className="counter">{cartCount}</span>
          </button>
        </div>
      </header>

      {mobileMenu && (
        <div className="mobile-menu">
          <a href="#catalog" onClick={() => setMobileMenu(false)}>КАТАЛОГ</a>
          <a href="#faq" onClick={() => setMobileMenu(false)}>FAQ</a>
          <a href="https://t.me/alaskacom" target="_blank" rel="noreferrer">ПОДДЕРЖКА @alaskacom</a>
          <button className="mobile-account-link" onClick={() => { setAccountOpen(true); setMobileMenu(false) }}>{accountUser ? 'МОЙ КАБИНЕТ' : 'ВОЙТИ В АККАУНТ'}</button>
        </div>
      )}

      <section className="minimal-intro" id="home">
        <span className="eyebrow"><span className="green-dot" /> ALASKA STORE / ONLINE</span>
        <h1>ОДЕЖДА<br /><span>РАЗНЫХ БРЕНДОВ.</span></h1>
        <p>Подбираем актуальные вещи разных брендов.<br />Выбирай своё в каталоге.</p>
        <button className="primary-button" onClick={scrollToCatalog}>
          ПЕРЕЙТИ В КАТАЛОГ <ArrowRight size={18} />
        </button>
      </section>

      {featuredProducts.length > 0 && (
        <section className="featured-section" aria-label="Рекомендуемые товары">
          <div className="featured-heading"><div><span className="eyebrow">01 / ALASKA SELECTION</span><h2>ВЫБОР <span>ALASKA.</span></h2><p>Подборка товаров из актуального каталога.</p></div><button className="text-link-button" onClick={scrollToCatalog}>ВЕСЬ КАТАЛОГ <ArrowRight size={15} /></button></div>
          <div className="featured-grid">
            {featuredProducts.map(product => <button className="featured-card" key={product.id} onClick={() => openProduct(product)}>
              <span className="featured-photo">{product.image ? <img src={product.image} alt={product.name} loading="lazy" /> : <span>ALASKA®</span>}</span>
              <span className="featured-meta"><span>{product.category}</span><strong>{product.name}</strong><b>{money(product.price)}</b></span>
            </button>)}
          </div>
        </section>
      )}

      <section className="catalog-section" id="catalog">
        <div className="catalog-heading">
          <div>
            <span className="eyebrow">02 / КАТАЛОГ МАГАЗИНА</span>
            <h2>THE CATALOG<span>.</span></h2>
            <p>Выбирай вещи, которые подходят именно тебе.</p>
          </div>

          <span className="product-count">
            {filteredProducts.length.toString().padStart(2, '0')} PRODUCTS
          </span>
        </div>

        <div className="catalog-toolbar">
          <div className="category-list">
            <button
              className={category === 'Все' && !showFavorites ? 'category active' : 'category'}
              onClick={() => {
                setCategory('Все')
                setShowFavorites(false)
              }}
            >
              ВСЕ ТОВАРЫ ({products.length})
            </button>
            {categories.map(item => (
              <button
                key={item}
                className={category === item && !showFavorites ? 'category active' : 'category'}
                onClick={() => {
                  setCategory(item)
                  setShowFavorites(false)
                }}
              >
                {item}
              </button>
            ))}
            <button
              className={showFavorites ? 'category active' : 'category'}
              onClick={() => setShowFavorites(value => !value)}
            >
              <Heart size={13} /> ИЗБРАННОЕ ({favorites.length})
            </button>
          </div>

          <label className="catalog-sort"><SlidersHorizontal size={15} /><span>СОРТИРОВКА</span><select value={sortOrder} onChange={event => setSortOrder(event.target.value as typeof sortOrder)}><option value="newest">Сначала новые</option><option value="price-asc">Сначала дешевле</option><option value="price-desc">Сначала дороже</option><option value="name">По названию</option></select></label>
        </div>

        {productsError && <p className="empty-state" role="alert">{productsError}</p>}
        {productsLoading && <p className="empty-state">ЗАГРУЖАЕМ ТОВАРЫ...</p>}
        <div className="product-grid" style={{ display: productsLoading || productsError ? 'none' : undefined }}>
          {sortedProducts.map(product => (
            <article
              className="product-card"
              key={product.id}
              onClick={() => openProduct(product)}
              role="button"
              tabIndex={0}
              onKeyDown={event => {
                if (event.key === 'Enter' || event.key === ' ') {
                  event.preventDefault()
                  openProduct(product)
                }
              }}
              style={{ cursor: 'pointer' }}
            >
              <div className="product-image">
                <img src={product.image} alt={product.name} />

                {(product.tag || product.premiumOnly) && (
                  <span className="product-tag">{product.premiumOnly ? 'ALASKA VIP' : product.tag}</span>
                )}

                <button
                  className={
                    favorites.includes(product.id)
                      ? 'favorite-button selected'
                      : 'favorite-button'
                  }
                  onClick={event => {
                    event.stopPropagation()
                    toggleFavorite(product.id)
                  }}
                  aria-label="Добавить в избранное"
                >
                  <Heart
                    size={19}
                    fill={favorites.includes(product.id) ? 'currentColor' : 'none'}
                  />
                </button>

                <button
                  className="quick-add"
                  onClick={event => {
                    event.stopPropagation()
                    openProduct(product)
                  }}
                >
                  ВЫБРАТЬ ТОВАР <Plus size={16} />
                </button>
              </div>

              <div className="product-info">
                <div>
                  <span className="product-category">{product.category}</span>
                  <h3>{product.name}</h3>
                </div>

                <div className="product-price">
                  <strong>{money(product.price)}</strong>
                  {product.oldPrice && <del>{money(product.oldPrice)}</del>}
                </div>
              </div>
            </article>
          ))}
        </div>

        {!productsLoading && !productsError && filteredProducts.length === 0 && (
          <div className="empty-state">
            <h3>NOT FOUND.</h3>
            <p>По вашему запросу ничего не найдено.</p>

            <button
              className="primary-button"
              onClick={() => {
                setSearch('')
                setCategory('Все')
                setShowFavorites(false)
              }}
            >
              СБРОСИТЬ ФИЛЬТРЫ
            </button>
          </div>
        )}
      </section>

      <section className="faq-section" id="faq">
        <div className="faq-heading">
          <span className="eyebrow">02 / ПОМОЩЬ ПОКУПАТЕЛЮ</span>
          <h2>ЧАСТЫЕ <span>ВОПРОСЫ.</span></h2>
          <p>Коротко о заказах и работе магазина.</p>
        </div>
        <div className="faq-list">
          <details>
            <summary>Как оформить заказ?</summary>
            <p>Добавьте товары в корзину, заполните данные доставки и отправьте заказ. Менеджер свяжется с вами для подтверждения.</p>
          </details>
          <details>
            <summary>Как узнать, есть ли нужный размер?</summary>
            <p>Напишите нам название товара и нужный размер — проверим актуальное наличие.</p>
          </details>
          <details>
            <summary>Как осуществляется доставка?</summary>
            <p>Условия и стоимость доставки согласовываются при оформлении заказа.</p>
          </details>
          <details>
            <summary>Как связаться с поддержкой?</summary>
            <p>Напишите нам в Telegram: @alaskacom. Ответим на вопросы по товарам и заказам.</p>
          </details>
        </div>
      </section>

      <footer className="footer" id="footer">
        <div className="footer-main">
          <div>
            <a href="#home" className="footer-logo">ALASKA<span>®</span></a>
            <p>МАГАЗИН ОДЕЖДЫ И АКСЕССУАРОВ.</p>
          </div>

          <div className="footer-links">
            <div>
              <span>EXPLORE</span>
              <a href="#catalog">Каталог</a>
              <a href="#faq">FAQ</a>
              <a href="#/privacy">Политика конфиденциальности</a>
              <a href="#/terms">Правила пользования</a>
              <a href="#/consent">Согласие на обработку данных</a>
            </div>

            <div>
              <span>CONTACT</span>
              <a href="https://t.me/alaskacom" target="_blank" rel="noreferrer">
                @alaskacom
              </a>
            </div>
          </div>
        </div>

        <div className="footer-bottom">
          <span>© 2026 ALASKA STORE. МАГАЗИН ОДЕЖДЫ И АКСЕССУАРОВ.</span>
          <span>MADE FOR INDIVIDUALS.</span>
          <a href="#home">BACK TO TOP ↑</a>
          <a href="#/admin">ADMIN ↗</a>
        </div>
      </footer>


      <nav className="mobile-bottom-nav" aria-label="Быстрая навигация">
        <a href="#home">ГЛАВНАЯ</a>
        <a href="#catalog">КАТАЛОГ</a>
        <button type="button" onClick={() => { setShowFavorites(true); scrollToCatalog() }}>ИЗБРАННОЕ</button>
        <button type="button" onClick={() => setCartOpen(true)}>КОРЗИНА <span>{cartCount}</span></button>
        <button type="button" onClick={() => setAccountOpen(true)}>КАБИНЕТ</button>
      </nav>

      {accountOpen && (
        <div className="product-modal-backdrop" onClick={() => setAccountOpen(false)}>
          <section className="account-modal" onClick={event => event.stopPropagation()}>
            <button className="modal-close" onClick={() => setAccountOpen(false)} aria-label="Закрыть"><X /></button>
            <span className="eyebrow">ALASKA STORE / CUSTOMER ACCOUNT</span>
            {accountUser ? (
              <>
                <h2>ЛИЧНЫЙ КАБИНЕТ.</h2>
                <p>{accountUser.email}</p>
                {loyaltyPoints !== null && <section className="club-card"><div className="club-card-top"><span>ALASKA CLUB / LOYALTY</span><b>{loyaltyTier}</b></div><strong>{loyaltyPoints.toLocaleString('ru-RU')} <small>БАЛЛОВ</small></strong><p>Покупок на {money(lifetimeSpend)} · {loyaltyTier === 'GOLD' ? 'Максимальный уровень достигнут' : `До ${loyaltyTier === 'START' ? 'SILVER' : 'GOLD'}: ${money(Math.max(0, (loyaltyNext || 0) - lifetimeSpend))}`}</p><div className="club-progress"><span style={{ width: `${loyaltyProgress}%` }} /></div><div className="club-levels"><span className={loyaltyTier === 'START' ? 'active' : ''}>START</span><span className={loyaltyTier === 'SILVER' ? 'active' : ''}>SILVER</span><span className={loyaltyTier === 'GOLD' ? 'active' : ''}>GOLD</span></div></section>}
                {loyaltyHistory.length > 0 && <div className="loyalty-history"><strong>ИСТОРИЯ БОНУСОВ</strong>{loyaltyHistory.map(item => <div key={item.id}><span>{item.description || 'Операция'}</span><b className={Number(item.points_change) >= 0 ? 'positive' : 'negative'}>{Number(item.points_change) > 0 ? '+' : ''}{item.points_change}</b></div>)}</div>}
                {birthdayActive && <p className="club-birthday-offer">С ДНЁМ РОЖДЕНИЯ! СЕГОДНЯ ДЛЯ ТЕБЯ СКИДКА 5% НА ЗАКАЗ.</p>}
                <div className={isPremium ? 'vip-account-card active' : 'vip-account-card'}>
                  <span>ALASKA VIP MEMBERSHIP</span>
                  <strong>{customerProfile?.is_blocked ? 'АККАУНТ ОГРАНИЧЕН' : isPremium ? 'PREMIUM АКТИВЕН' : 'СТАНЬ УЧАСТНИКОМ VIP'}</strong>
                  {isPremium ? <><small>Доступ до: {new Date(customerProfile.premium_until).toLocaleDateString('ru-RU')}</small><small>Повышенный кешбэк: {Number(customerProfile.premium_cashback_percent || 5)}% · Еженедельная скидка: {Number(customerProfile.weekly_discount_percent || 10)}%</small><small>Открыт ранний доступ к закрытым товарам и VIP-промокодам.</small></> : <small>Ранний доступ к новинкам, повышенный кешбэк и закрытые еженедельные скидки. Активация после оформления подписки.</small>}
                </div>
                <form className="account-profile-form" onSubmit={async event => { event.preventDefault(); setProfileSaving(true); setProfileMessage(''); const { error } = await supabase.auth.updateUser({ data: { full_name: profileName.trim(), phone: profilePhone.trim(), birthday } }); setProfileSaving(false); setProfileMessage(error ? 'Не удалось сохранить данные: ' + error.message : 'Данные профиля сохранены.'); }}>
                  <strong>МОИ ДАННЫЕ</strong>
                  <label>Имя и фамилия<input value={profileName} onChange={event => setProfileName(event.target.value)} maxLength={100} autoComplete="name" /></label>
                  <label>Телефон<input value={profilePhone} onChange={event => setProfilePhone(event.target.value)} maxLength={30} autoComplete="tel" /></label>
                  <label>Дата рождения<input type="date" value={birthday} onChange={event => setBirthday(event.target.value)} /></label>
                  {profileMessage && <small className="account-message">{profileMessage}</small>}
                  <button className="primary-button" type="submit" disabled={profileSaving}>{profileSaving ? 'СОХРАНЕНИЕ...' : 'СОХРАНИТЬ ДАННЫЕ'}</button>
                </form>
                <div className="account-orders-heading"><strong>МОИ ЗАКАЗЫ</strong><button className="admin-quiet" onClick={() => void loadCustomerOrders()}>ОБНОВИТЬ</button></div>
                {accountLoading ? <p>ЗАГРУЗКА ЗАКАЗОВ...</p> : accountOrders.length ? accountOrders.map(order => (
                  <article className="account-order" key={order.id}>
                    <div><strong>{order.order_number}</strong><span>{new Date(order.created_at).toLocaleDateString('ru-RU')}</span></div>
                    <b>{order.status}</b>
                    <p>{(Array.isArray(order.items) ? order.items : []).map((item: any) => item.name + ' × ' + item.quantity).join(', ')}</p>
                    <strong>{money(Number(order.total))}</strong>
                    <p><span>Доставка: </span>{order.delivery_method || 'уточняется'} · {order.delivery_status || 'Ожидает отправки'}</p>
                    <div className="order-progress"><span className={order.status === 'Отменён' ? 'cancelled' : 'done'}>ПРИНЯТ</span><span className={['В обработке','Отправлен','Завершён'].includes(order.status) ? 'done' : ''}>ОБРАБОТКА</span><span className={['Отправлен','Завершён'].includes(order.status) ? 'done' : ''}>ОТПРАВЛЕН</span><span className={order.status === 'Завершён' ? 'done' : ''}>ЗАВЕРШЁН</span></div>
                    {order.tracking_number && <p>Трек-номер: <strong>{order.tracking_number}</strong></p>}
                    {order.tracking_url && <a href={order.tracking_url} target="_blank" rel="noreferrer">ОТСЛЕДИТЬ ПОСЫЛКУ ↗</a>}
                  </article>
                )) : <p>Заказов, привязанных к этому аккаунту, пока нет.</p>}
                <button className="primary-button" onClick={async () => { await supabase.auth.signOut(); setAccountUser(null); setAccountOrders([]) }}>ВЫЙТИ</button>
              </>
            ) : (
              <>
                <h2>{accountMode === 'login' ? 'ВХОД В КАБИНЕТ.' : 'СОЗДАТЬ АККАУНТ.'}</h2>
                <p>Здесь можно отслеживать статусы своих заказов.</p>
                <form className="account-form" onSubmit={async event => {
                  event.preventDefault()
                  setAccountLoading(true)
                  setAccountMessage('')
                  const result = accountMode === 'login'
                    ? await supabase.auth.signInWithPassword({ email: accountEmail.trim(), password: accountPassword })
                    : await supabase.auth.signUp({ email: accountEmail.trim(), password: accountPassword })
                  if (result.error) setAccountMessage(result.error.message)
                  else if (accountMode === 'signup' && !result.data.session) setAccountMessage('Подтвердите регистрацию по ссылке в письме, затем войдите.')
                  else { setAccountUser(result.data.user); setAccountMessage('Аккаунт готов. Новые заказы будут привязаны к нему.') }
                  setAccountLoading(false)
                }}>
                  <label>Email<input type="email" value={accountEmail} onChange={e => setAccountEmail(e.target.value)} required autoComplete="email" /></label>
                  <label>Пароль<input type="password" value={accountPassword} onChange={e => setAccountPassword(e.target.value)} required minLength={6} autoComplete={accountMode === 'login' ? 'current-password' : 'new-password'} /></label>
                  {accountMode === 'signup' && <label className="legal-consent"><input type="checkbox" required /> <span>Я принимаю <a href="#/terms" target="_blank" rel="noreferrer">Правила пользования</a>, даю <a href="#/consent" target="_blank" rel="noreferrer">согласие на обработку персональных данных</a> и ознакомлен(а) с <a href="#/privacy" target="_blank" rel="noreferrer">Политикой конфиденциальности</a>.</span></label>}
                  {accountMessage && <p>{accountMessage}</p>}
                  <button className="primary-button" type="submit" disabled={accountLoading}>{accountLoading ? 'ПОДОЖДИТЕ...' : accountMode === 'login' ? 'ВОЙТИ' : 'ЗАРЕГИСТРИРОВАТЬСЯ'}</button>
                </form>
                <button className="account-switch" onClick={() => { setAccountMode(accountMode === 'login' ? 'signup' : 'login'); setAccountMessage('') }}>
                  {accountMode === 'login' ? 'НЕТ АККАУНТА? РЕГИСТРАЦИЯ' : 'УЖЕ ЕСТЬ АККАУНТ? ВОЙТИ'}
                </button>
              </>
            )}
          </section>
        </div>
      )}

      {selectedProduct && (
        <div
          className="product-modal-backdrop"
          onClick={() => setSelectedProduct(null)}
        >
          <section
            className="product-modal"
            onClick={event => event.stopPropagation()}
          >
            <button
              className="modal-close"
              onClick={() => setSelectedProduct(null)}
              aria-label="Закрыть"
            >
              <X />
            </button>

            <div className="modal-image">
              <img src={selectedProduct.image} alt={selectedProduct.name} />
            </div>

            <div className="modal-details">
              <span className="eyebrow">
                {selectedProduct.category} / ALASKA®
              </span>

              <h2>{selectedProduct.name}</h2>

              <div className="modal-price-row"><strong className="modal-price">{money(selectedProduct.price)}</strong>{selectedProduct.oldPrice && <del className="modal-old-price">{money(selectedProduct.oldPrice)}</del>}{selectedProduct.tag && <span className="product-tag">{selectedProduct.tag}</span>}</div>

              <p className="modal-description">
                {selectedProduct.description}
              </p>

              <ProductReviews productId={selectedProduct.id} accountUser={accountUser} />
              {selectedProduct.stockTracking && (stockFor(selectedProduct, selectedSize, selectedColor) || 0) <= 0 && <div className="restock-box"><strong>НЕТ НУЖНОГО ВАРИАНТА?</strong><p>Оставь заявку — сообщим о поступлении через поддержку магазина.</p><button type="button" className="text-link-button" disabled={waitlistLoading} onClick={async () => {
                if (!accountUser) { setAccountMessage('Войди в аккаунт, чтобы подписаться на поступление.'); setAccountOpen(true); return }
                setWaitlistLoading(true); setWaitlistMessage('')
                const { data: existing } = await supabase.from('restock_requests').select('id').eq('user_id', accountUser.id).eq('product_id', selectedProduct.id).eq('size', selectedSize).eq('color', selectedColor).eq('status', 'waiting').maybeSingle()
                if (existing) setWaitlistMessage('Ты уже подписан на этот вариант.')
                else { const { error } = await supabase.from('restock_requests').insert({ user_id: accountUser.id, product_id: selectedProduct.id, product_name: selectedProduct.name, size: selectedSize, color: selectedColor, email: accountUser.email || '', status: 'waiting' }); setWaitlistMessage(error ? 'Не удалось сохранить заявку: ' + error.message : 'Заявка сохранена. При поступлении свяжемся с тобой.') }
                setWaitlistLoading(false)
              }}>{waitlistLoading ? 'ОТПРАВКА...' : 'УВЕДОМИТЬ О ПОСТУПЛЕНИИ'}</button>{waitlistMessage && <small>{waitlistMessage}</small>}</div>}

              <div className="option-block">
                <span>РАЗМЕР</span>

                <div className="option-list">
                  {selectedProduct.sizes.map(size => (
                    <button
                      key={size}
                      className={
                        selectedSize === size
                          ? 'option-button active'
                          : 'option-button'
                      }
                      onClick={() => setSelectedSize(size)}
                      
                    >
                      {size}
                    </button>
                  ))}
                </div>
              </div>

              <div className="option-block">
                <span>ЦВЕТ</span>

                <div className="option-list">
                  {selectedProduct.colors.map(color => (
                    <button
                      key={color}
                      className={
                        selectedColor === color
                          ? 'option-button active'
                          : 'option-button'
                      }
                      onClick={() => setSelectedColor(color)}
                      
                    >
                      {color}
                    </button>
                  ))}
                </div>
              </div>

              {selectedProduct.stockTracking && <p className="stock-availability">{(stockFor(selectedProduct, selectedSize, selectedColor) || 0) > 0 ? 'В наличии: ' + stockFor(selectedProduct, selectedSize, selectedColor) + ' шт.' : 'Нет в наличии'}</p>}
              <button className="primary-button modal-add" onClick={addToCart} disabled={selectedProduct.stockTracking && (stockFor(selectedProduct, selectedSize, selectedColor) || 0) <= (cart.find(item => item.productId === selectedProduct.id && item.size === selectedSize && item.color === selectedColor)?.quantity || 0)}>
                {addedMessage ? (
                  <>ДОБАВЛЕНО <Check size={17} /></>
                ) : (
                  <>ДОБАВИТЬ В КОРЗИНУ <ShoppingBag size={17} /></>
                )}
              </button>

              {addedMessage && (
                <p className="added-note">Товар добавлен в корзину.</p>
              )}

              <p className="modal-footnote">
                Доставка рассчитывается при оформлении заказа.
              </p>
            </div>
          </section>
        </div>
      )}

      {cartOpen && (
        <div
          className="cart-backdrop"
          onClick={() => setCartOpen(false)}
        >
          <aside
            className="cart-panel"
            onClick={event => event.stopPropagation()}
          >
            <div className="cart-header">
              <div>
                <span className="eyebrow">ALASKA® / YOUR SELECTION</span>
                <h2>YOUR BAG<span>.</span></h2>
              </div>

              <button
                className="icon-button"
                onClick={() => setCartOpen(false)}
                aria-label="Закрыть корзину"
              >
                <X />
              </button>
            </div>

            {orderPlaced ? (
              <div className="order-success">
                <Check size={42} />
                <span className="eyebrow">ALASKA STORE / ORDER SENT</span>
                <h3>ЗАКАЗ ПРИНЯТ.</h3>
                <p>Номер заказа: <strong>{orderPlaced}</strong></p>
                <p>Мы свяжемся с вами для подтверждения заказа и согласования доставки.</p>
                <button className="primary-button" onClick={() => {
                  setOrderPlaced('')
                  setCheckoutOpen(false)
                  setCartOpen(false)
                }}>ЗАКРЫТЬ</button>
              </div>
            ) : checkoutOpen ? (
              <form className="checkout-form" onSubmit={async event => {
                event.preventDefault()
                if (!cartProducts.length || orderSubmitting) return
                if (accountUser && customerProfile?.is_blocked) { setOrderError('Оформление заказов для этого аккаунта ограничено. Обратись в поддержку магазина.'); return }
                setOrderSubmitting(true)
                setOrderError('')
                const orderNumber = 'AL-' + Date.now().toString().slice(-8)
                const orderItems = cartProducts.map(item => ({
                  product_id: item.product.id,
                  name: item.product.name,
                  category: item.product.category,
                  price: item.product.price,
                  size: item.size,
                  color: item.color,
                  quantity: item.quantity,
                  line_total: item.product.price * item.quantity,
                  image: item.product.image,
                }))
                try {
                  const { error } = await supabase.from('orders').insert({
                    order_number: orderNumber,
                    user_id: accountUser?.id ?? null,
                    customer_name: customer.name.trim(),
                    phone: customer.phone.trim(),
                    city: customer.city.trim(),
                    address: customer.address.trim(),
                    delivery_method: customer.deliveryMethod,
                    comment: customer.comment.trim() || null,
                    items: orderItems,
                    total,
                    promo_code: promoApplied?.code ?? null,
                    discount_amount: discount,
                    status: 'Новый',
                  })
                  if (error) {
                    console.error('ALASKA order insert failed:', error)
                    setOrderError(`Ошибка отправки: ${error.message}${error.code ? ` (код: ${error.code})` : ''}${error.details ? ` — ${error.details}` : ''}`)
                    return
                  }
                  if (promoApplied) {
                    await supabase.rpc('increment_promo_usage', { p_code: promoApplied.code })
                  }
                  updateCart(() => [])
                  clearPromo()
                  setOrderPlaced(orderNumber)
                } catch (error) {
                  console.error('ALASKA order request failed:', error)
                  const message = error instanceof Error ? error.message : String(error)
                  setOrderError(`Ошибка соединения: ${message}`)
                } finally {
                  setOrderSubmitting(false)
                }
              }}>
                <button type="button" className="checkout-back" onClick={() => setCheckoutOpen(false)}>← НАЗАД В КОРЗИНУ</button>
                <span className="eyebrow">02 / DELIVERY DETAILS</span>
                <h3>ОФОРМЛЕНИЕ ЗАКАЗА</h3>
                <div className="checkout-summary">
                  <span>{cartCount} товара(ов){promoApplied ? ` · ${promoApplied.code}` : ''}</span>
                  <strong>{money(total)}</strong>
                </div>
                {discount > 0 && <p className="promo-checkout-note">{birthdayDiscount > 0 && birthdayDiscount === discount ? 'Подарок ко дню рождения' : promoApplied ? 'Скидка по промокоду' : 'Персональная скидка'}: −{money(discount)}</p>}
                <label>Имя и фамилия<input value={customer.name} onChange={e => setCustomer({...customer, name:e.target.value})} autoComplete="name" required maxLength={100} placeholder="Как к вам обращаться?" /></label>
                <label>Телефон<input value={customer.phone} onChange={e => setCustomer({...customer, phone:e.target.value})} autoComplete="tel" required maxLength={30} placeholder="+7 900 000-00-00" /></label>
                <label>Город<input value={customer.city} onChange={e => setCustomer({...customer, city:e.target.value})} autoComplete="address-level2" required maxLength={100} placeholder="Город доставки" /></label>
                <label>Адрес или пункт выдачи<input value={customer.address} onChange={e => setCustomer({...customer, address:e.target.value})} autoComplete="street-address" required maxLength={250} placeholder="Адрес / пункт выдачи" /></label>
                <label>СЛУЖБА ДОСТАВКИ<select value={customer.deliveryMethod} onChange={e => setCustomer({...customer, deliveryMethod:e.target.value})} required><option value="СДЭК">СДЭК</option><option value="Почта России">Почта России</option></select></label>
                <p className="checkout-note">После оформления менеджер уточнит ближайший пункт выдачи или адрес и сообщит стоимость доставки.</p>
                <label>Комментарий к заказу<textarea value={customer.comment} onChange={e => setCustomer({...customer, comment:e.target.value})} rows={3} maxLength={1000} placeholder="Пожелания по заказу (необязательно)" /></label>
                <label className="legal-consent"><input type="checkbox" required /> <span>Я даю согласие на обработку персональных данных для оформления и исполнения заказа и ознакомлен(а) с <a href="#/privacy" target="_blank" rel="noreferrer">Политикой конфиденциальности</a> и <a href="#/terms" target="_blank" rel="noreferrer">Правилами пользования</a>. <a href="#/consent" target="_blank" rel="noreferrer">Текст согласия</a>.</span></label>
                {orderError && <p className="checkout-error">{orderError}</p>}
                <button className="primary-button checkout-submit" type="submit" disabled={orderSubmitting}>
                  {orderSubmitting ? 'ОТПРАВКА...' : 'ПОДТВЕРДИТЬ ЗАКАЗ'} <ArrowRight size={17} />
                </button>
                <p className="checkout-note">Оплата и окончательная стоимость доставки согласовываются после подтверждения заказа менеджером.</p>
              </form>
            ) : cartProducts.length === 0 ? (
              <div className="cart-empty">
                <ShoppingBag size={40} />
                <h3>YOUR BAG IS EMPTY.</h3>
                <p>Добавь товары из каталога.</p>

                <button
                  className="primary-button"
                  onClick={() => {
                    setCartOpen(false)
                    scrollToCatalog()
                  }}
                >
                  GO SHOPPING <ArrowRight size={16} />
                </button>
              </div>
            ) : (
              <>
                <div className="cart-items">
                  {cartProducts.map(item => (
                    <div className="cart-item" key={item.key}>
                      <img src={item.product.image} alt={item.product.name} />

                      <div className="cart-item-info">
                        <span>{item.product.category}</span>
                        <h3>{item.product.name}</h3>

                        <p>
                          Размер: {item.size} · Цвет: {item.color}
                          {item.product.stockTracking && <span className="stock-cart-note"> · Остаток: {stockFor(item.product, item.size, item.color)}</span>}
                        </p>

                        <strong>
                          {money(item.product.price * item.quantity)}
                        </strong>

                        <div className="quantity-control">
                          <button
                            onClick={() => changeQuantity(item.key, -1)}
                            aria-label="Уменьшить"
                          >
                            <Minus size={13} />
                          </button>

                          <span>{item.quantity}</span>

                          <button
                            onClick={() => changeQuantity(item.key, 1)}
                            aria-label="Увеличить"
                          >
                            <Plus size={13} />
                          </button>
                        </div>
                      </div>

                      <button
                        className="remove-item"
                        onClick={() => removeFromCart(item.key)}
                        aria-label="Удалить товар"
                      >
                        <X size={17} />
                      </button>
                    </div>
                  ))}
                </div>

                <div className="cart-total">
                  <div className="promo-entry">
                    <label htmlFor="cart-promo">ПРОМОКОД</label>
                    <div>
                      <input id="cart-promo" value={promoInput} onChange={event => setPromoInput(event.target.value.toUpperCase())} placeholder="ВВЕДИ КОД" maxLength={40} disabled={!!promoApplied} />
                      {promoApplied
                        ? <button type="button" onClick={clearPromo}>УБРАТЬ</button>
                        : <button type="button" onClick={applyPromo} disabled={promoLoading}>{promoLoading ? '...' : 'ПРИМЕНИТЬ'}</button>}
                    </div>
                    {promoMessage && <small className={promoApplied ? 'promo-success' : 'promo-error'}>{promoMessage}</small>}
                  </div>
                  <div>
                    <span>ПОДЫТОГ</span><strong>{money(subtotal)}</strong>
                  </div>
                  {discount > 0 && <div><span>СКИДКА</span><strong className="promo-success">−{money(discount)}</strong></div>}
                  <div>
                    <span>TOTAL</span>
                    <strong>{money(total)}</strong>
                  </div>

                  <button
                    className="primary-button"
                    onClick={() => {
                      setCheckoutOpen(true)
                      setOrderError('')
                    }}
                  >
                    ОФОРМИТЬ ЗАКАЗ <ArrowRight size={17} />
                  </button>

                  <p>Доставка рассчитывается при оформлении заказа.</p>
                </div>
              </>
            )}
          </aside>
        </div>
      )}
    </main>
  )
}

export default function App() {
  const [route, setRoute] = useState(window.location.hash)

  useEffect(() => {
    const handleHashChange = () => setRoute(window.location.hash)
    window.addEventListener('hashchange', handleHashChange)
    return () => window.removeEventListener('hashchange', handleHashChange)
  }, [])

  if (route === '#/admin' || route.startsWith('#admin-')) return <AdminPanel />
  if (route === '#/privacy') return <LegalPages page="privacy" />
  if (route === '#/terms') return <LegalPages page="terms" />
  if (route === '#/consent') return <LegalPages page="consent" />
  return <Storefront />
}
