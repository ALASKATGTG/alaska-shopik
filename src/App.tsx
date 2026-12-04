
import { useMemo, useState } from 'react'
import {
  ArrowDown,
  ArrowRight,
  Search,
  ShoppingBag,
  Heart,
  Menu,
  X,
  Plus,
  Minus,
  SlidersHorizontal,
  Instagram,
  Send,
  MoveUpRight,
} from 'lucide-react'

type Product = {
  id: number
  name: string
  category: string
  price: number
  oldPrice?: number
  image: string
  tag?: string
}

const products: Product[] = [
  {
    id: 1,
    name: 'ALASKA OVERSIZE HOODIE',
    category: 'Худи',
    price: 6990,
    oldPrice: 8990,
    tag: 'BESTSELLER',
    image: 'https://images.unsplash.com/photo-1556821840-3a63f95609a7?w=900&q=85',
  },
  {
    id: 2,
    name: 'CORE HEAVY T-SHIRT',
    category: 'Футболки',
    price: 3290,
    tag: 'NEW',
    image: 'https://images.unsplash.com/photo-1521572163474-6864f9cf17ab?w=900&q=85',
  },
  {
    id: 3,
    name: 'URBAN CARGO PANTS',
    category: 'Брюки',
    price: 5990,
    image: 'https://images.unsplash.com/photo-1517438476312-10d79c077509?w=900&q=85',
  },
  {
    id: 4,
    name: 'ALASKA ZIP JACKET',
    category: 'Верхняя одежда',
    price: 8990,
    tag: 'LIMITED',
    image: 'https://images.unsplash.com/photo-1551028719-00167b16eac5?w=900&q=85',
  },
  {
    id: 5,
    name: 'ESSENTIAL SWEATPANTS',
    category: 'Брюки',
    price: 4990,
    image: 'https://images.unsplash.com/photo-1506629905607-d9a9d5c9b4a5?w=900&q=85',
  },
  {
    id: 6,
    name: 'ALASKA STREET CAP',
    category: 'Аксессуары',
    price: 2490,
    image: 'https://images.unsplash.com/photo-1588850561407-ed78c282e89b?w=900&q=85',
  },
  {
    id: 7,
    name: 'GRAPHIC OVERSIZE TEE',
    category: 'Футболки',
    price: 3790,
    image: 'https://images.unsplash.com/photo-1503341504253-dff4815485f1?w=900&q=85',
  },
  {
    id: 8,
    name: 'TECHNICAL PUFFER',
    category: 'Верхняя одежда',
    price: 12990,
    tag: 'NEW',
    image: 'https://images.unsplash.com/photo-1544923246-77307dd654cb?w=900&q=85',
  },
]

const categories = [
  'Все',
  'Футболки',
  'Худи',
  'Брюки',
  'Верхняя одежда',
  'Аксессуары',
]

const money = (price: number) =>
  new Intl.NumberFormat('ru-RU').format(price) + ' ₽'

export default function App() {
  const [category, setCategory] = useState('Все')
  const [search, setSearch] = useState('')
  const [favorites, setFavorites] = useState<number[]>([])
  const [cart, setCart] = useState<number[]>([])
  const [cartOpen, setCartOpen] = useState(false)
  const [mobileMenu, setMobileMenu] = useState(false)

  const filteredProducts = useMemo(() => {
    return products.filter((product) => {
      const matchesCategory =
        category === 'Все' || product.category === category
      const matchesSearch = product.name
        .toLowerCase()
        .includes(search.toLowerCase())

      return matchesCategory && matchesSearch
    })
  }, [category, search])

  const cartProducts = cart
    .map((id) => products.find((product) => product.id === id))
    .filter((product): product is Product => Boolean(product))

  const total = cartProducts.reduce((sum, product) => sum + product.price, 0)

  const toggleFavorite = (id: number) => {
    setFavorites((current) =>
      current.includes(id)
        ? current.filter((item) => item !== id)
        : [...current, id],
    )
  }

  const addToCart = (id: number) => {
    setCart((current) => [...current, id])
  }

  const removeFromCart = (index: number) => {
    setCart((current) => current.filter((_, i) => i !== index))
  }

  const scrollToCatalog = () => {
    document.getElementById('catalog')?.scrollIntoView({ behavior: 'smooth' })
    setMobileMenu(false)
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
          aria-label="Открыть меню"
        >
          {mobileMenu ? <X /> : <Menu />}
        </button>

        <a href="#home" className="logo">
          ALASKA<span>®</span>
        </a>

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
              onChange={(event) => {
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
            <span className="counter">{cart.length}</span>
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

          <h1>
            OWN
            <br />
            YOUR
            <br />
            <span>STYLE.</span>
          </h1>

          <p>
            Не следуй за трендами.
            <br />
            Создавай собственные правила.
          </p>

          <button className="primary-button" onClick={scrollToCatalog}>
            СМОТРЕТЬ КОЛЛЕКЦИЮ <ArrowRight size={18} />
          </button>
        </div>

        <div className="hero-bottom">
          <span>01 — 08 / NEW DROP</span>
          <span>DESIGNED FOR EVERYDAY MOVEMENT</span>
          <a href="#catalog">
            SCROLL TO EXPLORE <ArrowDown size={16} />
          </a>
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
            <h2>
              NEW
              <br />
              <span>COLLECTION.</span>
            </h2>
          </div>

          <p>
            Новая глава ALASKA.
            <br />
            Одежда для тех, кто выбирает
            <br />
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
                EXPLORE <ArrowUpRightIcon />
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
                EXPLORE <ArrowUpRightIcon />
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
            {categories.map((item) => (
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
          {filteredProducts.map((product) => (
            <article className="product-card" key={product.id}>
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
                  onClick={() => toggleFavorite(product.id)}
                  aria-label="Добавить в избранное"
                >
                  <Heart
                    size={19}
                    fill={
                      favorites.includes(product.id)
                        ? 'currentColor'
                        : 'none'
                    }
                  />
                </button>

                <button
                  className="quick-add"
                  onClick={() => addToCart(product.id)}
                >
                  ДОБАВИТЬ В КОРЗИНУ <Plus size={16} />
                </button>
              </div>

              <div className="product-info">
                <div>
                  <span className="product-category">{product.category}</span>
                  <h3>{product.name}</h3>
                </div>

                <div className="product-price">
                  <strong>{money(product.price)}</strong>
                  {product.oldPrice && (
                    <del>{money(product.oldPrice)}</del>
                  )}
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
          <h2>
            NOT MADE
            <br />
            TO <span>FIT IN.</span>
          </h2>

          <p>
            ALASKA — больше, чем одежда.
            Это свобода быть собой, не подстраиваться под ожидания
            и выбирать свой собственный стиль.
          </p>

          <a href="#catalog" className="text-link">
            DISCOVER ALASKA <ArrowRight size={17} />
          </a>

          <div className="manifesto-number">001 / 026</div>
        </div>
      </section>

      <section className="newsletter">
        <span className="eyebrow">04 / STAY CONNECTED</span>
        <h2>
          JOIN THE
          <br />
          <span>ALASKA WORLD.</span>
        </h2>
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
            <a href="#home" className="footer-logo">
              ALASKA<span>®</span>
            </a>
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
        </div>
      </footer>

      {cartOpen && (
        <div className="cart-backdrop" onClick={() => setCartOpen(false)}>
          <aside className="cart-panel" onClick={(e) => e.stopPropagation()}>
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
                  {cartProducts.map((product, index) => (
                    <div className="cart-item" key={`${product.id}-${index}`}>
                      <img src={product.image} alt={product.name} />

                      <div className="cart-item-info">
                        <span>{product.category}</span>
                        <h3>{product.name}</h3>
                        <strong>{money(product.price)}</strong>
                      </div>

                      <button
                        className="remove-item"
                        onClick={() => removeFromCart(index)}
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
                      alert('Оформление заказов подключим на следующем этапе.')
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

function ArrowUpRightIcon() {
  return <MoveUpRight size={17} />
}
