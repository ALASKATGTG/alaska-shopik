
import { useEffect, useMemo, useState } from 'react'
import AdminPanel from './AdminPanel'
import { supabase } from './lib/supabase'
import {
  ArrowDown, ArrowRight, Search, ShoppingBag, Heart, Menu, X,
  Plus, Minus, SlidersHorizontal, Send, MoveUpRight, Check,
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
}

type CartItem = {
  key: string
  productId: string
  size: string
  color: string
  quantity: number
}

const initialProducts: Product[] = [
  {
    id: 'local-1', name: 'ALASKA OVERSIZE HOODIE', category: 'Худи',
    price: 6990, oldPrice: 8990, tag: 'BESTSELLER',
    image: 'https://images.unsplash.com/photo-1556821840-3a63f95609a7?w=900&q=85',
    description: 'Объёмное худи в стиле ALASKA. Универсальная модель для повседневных образов.',
    sizes: ['S', 'M', 'L', 'XL'], colors: ['Чёрный', 'Серый'],
  },
  {
    id: 'local-2', name: 'CORE HEAVY T-SHIRT', category: 'Футболки',
    price: 3290, tag: 'NEW',
    image: 'https://images.unsplash.com/photo-1521572163474-6864f9cf17ab?w=900&q=85',
    description: 'Базовая футболка свободного кроя. Минимализм и комфорт на каждый день.',
    sizes: ['S', 'M', 'L', 'XL'], colors: ['Белый', 'Чёрный'],
  },
  {
    id: 'local-3', name: 'URBAN CARGO PANTS', category: 'Брюки',
    price: 5990,
    image: 'https://images.unsplash.com/photo-1517438476312-10d79c077509?w=900&q=85',
    description: 'Брюки карго с утилитарным характером и свободной посадкой.',
    sizes: ['S', 'M', 'L', 'XL'], colors: ['Чёрный', 'Хаки'],
  },
  {
    id: 'local-4', name: 'ALASKA ZIP JACKET', category: 'Верхняя одежда',
    price: 8990, tag: 'LIMITED',
    image: 'https://images.unsplash.com/photo-1551028719-00167b16eac5?w=900&q=85',
    description: 'Куртка на молнии для городских образов и прохладной погоды.',
    sizes: ['S', 'M', 'L', 'XL'], colors: ['Чёрный', 'Серый'],
  },
  {
    id: 'local-5', name: 'ESSENTIAL SWEATPANTS', category: 'Брюки',
    price: 4990,
    image: 'https://images.unsplash.com/photo-1506629905607-d9a9d5c9b4a5?w=900&q=85',
    description: 'Комфортные спортивные брюки лаконичного дизайна.',
    sizes: ['S', 'M', 'L', 'XL'], colors: ['Чёрный', 'Серый'],
  },
  {
    id: 'local-6', name: 'ALASKA STREET CAP', category: 'Аксессуары',
    price: 2490,
    image: 'https://images.unsplash.com/photo-1588850561407-ed78c282e89b?w=900&q=85',
    description: 'Универсальная кепка, завершающая повседневный streetwear-образ.',
    sizes: ['ONE SIZE'], colors: ['Чёрный', 'Белый'],
  },
  {
    id: 'local-7', name: 'GRAPHIC OVERSIZE TEE', category: 'Футболки',
    price: 3790,
    image: 'https://images.unsplash.com/photo-1503341504253-dff4815485f1?w=900&q=85',
    description: 'Футболка свободного кроя с акцентом на индивидуальный стиль.',
    sizes: ['S', 'M', 'L', 'XL'], colors: ['Белый', 'Чёрный'],
  },
  {
    id: 'local-8', name: 'TECHNICAL PUFFER', category: 'Верхняя одежда',
    price: 12990, tag: 'NEW',
    image: 'https://images.unsplash.com/photo-1544923246-77307dd654cb?w=900&q=85',
    description: 'Объёмная верхняя одежда в современном городском стиле.',
    sizes: ['S', 'M', 'L', 'XL'], colors: ['Чёрный', 'Серый'],
  },
]

const categories = ['Все', 'Футболки', 'Худи', 'Брюки', 'Верхняя одежда', 'Аксессуары']
const money = (price: number) => new Intl.NumberFormat('ru-RU').format(price) + ' ₽'

function Storefront() {
  const [category, setCategory] = useState('Все')
  const [search, setSearch] = useState('')
  const [products, setProducts] = useState<Product[]>(initialProducts)
  const [favorites, setFavorites] = useState<string[]>([])
  const [cart, setCart] = useState<CartItem[]>([])
  const [cartOpen, setCartOpen] = useState(false)
  const [mobileMenu, setMobileMenu] = useState(false)
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null)
  const [selectedSize, setSelectedSize] = useState('M')
  const [selectedColor, setSelectedColor] = useState('Чёрный')
  const [addedMessage, setAddedMessage] = useState(false)

  useEffect(() => {
    let active = true
    const loadProducts = async () => {
      const { data, error } = await supabase
        .from('products')
        .select('*')
        .eq('active', true)
        .order('created_at', { ascending: false })
      if (!active || error || !data || data.length === 0) return
      const mapped: Product[] = data.map((row: any) => ({
        id: String(row.id),
        name: row.name,
        category: row.category,
        price: Number(row.price),
        oldPrice: row.old_price == null ? undefined : Number(row.old_price),
        image: row.image || '',
        tag: row.tag || undefined,
        description: row.description || '',
        sizes: Array.isArray(row.sizes) && row.sizes.length ? row.sizes : ['ONE SIZE'],
        colors: Array.isArray(row.colors) && row.colors.length ? row.colors : ['Универсальный'],
      }))
      setProducts(mapped)
    }
    void loadProducts()
    return () => { active = false }
  }, [])

  const filteredProducts = useMemo(() => products.filter(product => {
    const matchesCategory = category === 'Все' || product.category === category
    const matchesSearch = product.name.toLowerCase().includes(search.toLowerCase())
    return matchesCategory && matchesSearch
  }), [category, search])

  const cartProducts = cart.flatMap(item => {
    const product = products.find(product => product.id === item.productId)
    return product ? [{ ...item, product }] : []
  })

  const total = cartProducts.reduce(
    (sum, item) => sum + item.product.price * item.quantity, 0,
  )
  const cartCount = cart.reduce((sum, item) => sum + item.quantity, 0)

  const scrollToCatalog = () => {
    document.getElementById('catalog')?.scrollIntoView({ behavior: 'smooth' })
    setMobileMenu(false)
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

    const key = `${selectedProduct.id}-${selectedSize}-${selectedColor}`

    setCart(current => {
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
    setCart(current => current
      .map(item => item.key === key
        ? { ...item, quantity: item.quantity + amount }
        : item)
      .filter(item => item.quantity > 0))
  }

  const removeFromCart = (key: string) => {
    setCart(current => current.filter(item => item.key !== key))
  }

  return (
    <main>
      <div className="announcement">
        <span>ALASKA® INDEPENDENT STREETWEAR</span>
        <span>ДОСТАВКА ПО ВСЕЙ РОССИИ</span>
        <span>NEW COLLECTION 2026</span>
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
          <a href="#about">О БРЕНДЕ</a>
          <a href="#collection">КОЛЛЕКЦИЯ</a>
          <a href="#footer">КОНТАКТЫ</a>
        </nav>

        <div className="header-actions">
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
          <a href="#about" onClick={() => setMobileMenu(false)}>О БРЕНДЕ</a>
          <a href="#collection" onClick={() => setMobileMenu(false)}>КОЛЛЕКЦИЯ</a>
          <a href="#footer" onClick={() => setMobileMenu(false)}>КОНТАКТЫ</a>
        </div>
      )}

      <section className="hero" id="home">
        <div className="hero-image" />
        <div className="hero-overlay" />

        <div className="hero-content">
          <div className="hero-label">
            <span className="green-dot" />
            INDEPENDENT FASHION BRAND / 2026
          </div>

          <h1>OWN<br />YOUR<br /><span>STYLE.</span></h1>
          <p>Не следуй за трендами.<br />Создавай собственные правила.</p>

          <button className="primary-button" onClick={scrollToCatalog}>
            СМОТРЕТЬ КОЛЛЕКЦИЮ <ArrowRight size={18} />
          </button>
        </div>

        <div className="hero-bottom">
          <span>01 — 08 / NEW DROP</span>
          <span>DESIGNED FOR EVERYDAY MOVEMENT</span>
          <a href="#catalog">SCROLL TO EXPLORE <ArrowDown size={16} /></a>
        </div>

        <div className="hero-index">A / 001</div>
      </section>

      <section className="ticker">
        <div>
          ALASKA® <span>✳</span> NO RULES <span>✳</span> OWN YOUR STYLE
          <span>✳</span> ALASKA® <span>✳</span> NO RULES <span>✳</span>
          OWN YOUR STYLE <span>✳</span>
        </div>
      </section>

      <section className="collection-section" id="collection">
        <div className="section-heading">
          <div>
            <span className="eyebrow">01 / THE LATEST DROP</span>
            <h2>NEW<br /><span>COLLECTION.</span></h2>
          </div>

          <p>
            Новая глава ALASKA.<br />
            Одежда для тех, кто выбирает<br />
            собственный путь.
          </p>
        </div>

        <div className="collection-grid">
          <div className="collection-card collection-card-large">
            <img
              src="https://images.unsplash.com/photo-1523398002811-999ca8dec234?w=1200&q=90"
              alt="Streetwear collection"
            />

            <div className="collection-card-content">
              <span>01 / EVERYDAY ESSENTIALS</span>
              <h3>DAILY<br />UNIFORM.</h3>
              <button onClick={scrollToCatalog}>
                EXPLORE <MoveUpRight size={17} />
              </button>
            </div>
          </div>

          <div className="collection-card">
            <img
              src="https://images.unsplash.com/photo-1529139574466-a303027c1d8b?w=900&q=90"
              alt="Urban fashion"
            />

            <div className="collection-card-content">
              <span>02 / STREET CULTURE</span>
              <h3>BE<br />YOURSELF.</h3>
              <button onClick={scrollToCatalog}>
                EXPLORE <MoveUpRight size={17} />
              </button>
            </div>
          </div>
        </div>
      </section>

      <section className="catalog-section" id="catalog">
        <div className="catalog-heading">
          <div>
            <span className="eyebrow">02 / SHOP ALASKA</span>
            <h2>THE CATALOG<span>.</span></h2>
            <p>Выбирай то, что отражает тебя.</p>
          </div>

          <span className="product-count">
            {filteredProducts.length.toString().padStart(2, '0')} PRODUCTS
          </span>
        </div>

        <div className="catalog-toolbar">
          <div className="category-list">
            {categories.map(item => (
              <button
                key={item}
                className={category === item ? 'category active' : 'category'}
                onClick={() => setCategory(item)}
              >
                {item}
              </button>
            ))}
          </div>

          <span className="filter-label">
            <SlidersHorizontal size={15} /> FILTER / CATEGORY
          </span>
        </div>

        <div className="product-grid">
          {filteredProducts.map(product => (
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

                {product.tag && (
                  <span className="product-tag">{product.tag}</span>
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

        {filteredProducts.length === 0 && (
          <div className="empty-state">
            <h3>NOT FOUND.</h3>
            <p>По вашему запросу ничего не найдено.</p>

            <button
              className="primary-button"
              onClick={() => {
                setSearch('')
                setCategory('Все')
              }}
            >
              СБРОСИТЬ ФИЛЬТРЫ
            </button>
          </div>
        )}
      </section>

      <section className="manifesto" id="about">
        <div className="manifesto-image">
          <img
            src="https://images.unsplash.com/photo-1523398002811-999ca8dec234?w=1200&q=90"
            alt="ALASKA streetwear"
          />
          <span>ALASKA® / EST. 2026</span>
        </div>

        <div className="manifesto-content">
          <span className="eyebrow">03 / OUR PHILOSOPHY</span>
          <h2>NOT MADE<br />TO <span>FIT IN.</span></h2>

          <p>
            ALASKA — больше, чем одежда. Это свобода быть собой,
            не подстраиваться под ожидания и выбирать свой собственный стиль.
          </p>

          <a href="#catalog" className="text-link">
            DISCOVER ALASKA <ArrowRight size={17} />
          </a>

          <div className="manifesto-number">001 / 026</div>
        </div>
      </section>

      <section className="newsletter">
        <span className="eyebrow">04 / STAY CONNECTED</span>
        <h2>JOIN THE<br /><span>ALASKA WORLD.</span></h2>
        <p>Будь первым, кто узнает о новых коллекциях.</p>

        <a
          className="primary-button"
          href="https://t.me/alaskacom"
          target="_blank"
          rel="noreferrer"
        >
          FOLLOW US <Send size={17} />
        </a>
      </section>

      <footer className="footer" id="footer">
        <div className="footer-main">
          <div>
            <a href="#home" className="footer-logo">ALASKA<span>®</span></a>
            <p>INDEPENDENT STREETWEAR BRAND.</p>
          </div>

          <div className="footer-links">
            <div>
              <span>EXPLORE</span>
              <a href="#catalog">Каталог</a>
              <a href="#collection">Коллекция</a>
              <a href="#about">О бренде</a>
            </div>

            <div>
              <span>CONTACT</span>
              <a href="https://t.me/alaskacom" target="_blank" rel="noreferrer">
                Telegram
              </a>
              <a href="mailto:alaska.store@example.com">Email</a>
            </div>
          </div>
        </div>

        <div className="footer-bottom">
          <span>© 2026 ALASKA STORE. ALL RIGHTS RESERVED.</span>
          <span>MADE FOR INDIVIDUALS.</span>
          <a href="#home">BACK TO TOP ↑</a>
          <a href="#/admin">ADMIN ↗</a>
        </div>
      </footer>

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

              <strong className="modal-price">
                {money(selectedProduct.price)}
              </strong>

              <p className="modal-description">
                {selectedProduct.description}
              </p>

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

              <button className="primary-button modal-add" onClick={addToCart}>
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

            {cartProducts.length === 0 ? (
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
                  <div>
                    <span>TOTAL</span>
                    <strong>{money(total)}</strong>
                  </div>

                  <button
                    className="primary-button"
                    onClick={() =>
                      alert('Корзина готова. Подключение оформления заказов — следующий этап.')
                    }
                  >
                    CHECKOUT <ArrowRight size={17} />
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
  return window.location.hash === '#/admin' ? <AdminPanel /> : <Storefront />
}
