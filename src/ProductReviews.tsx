import { useEffect, useMemo, useState } from 'react'
import { supabase } from './lib/supabase'

type ProductReview = {
  id: string
  rating: number
  comment: string
  images: string[] | null
  created_at: string
  user_id: string
}

type EligibleOrder = { id: string; order_number: string }

const stars = (rating: number) => '★'.repeat(rating) + '☆'.repeat(5 - rating)

export default function ProductReviews({ productId, accountUser }: { productId: string; accountUser: any }) {
  const [reviews, setReviews] = useState<ProductReview[]>([])
  const [eligibleOrders, setEligibleOrders] = useState<EligibleOrder[]>([])
  const [usedOrderIds, setUsedOrderIds] = useState<string[]>([])
  const [rating, setRating] = useState(5)
  const [comment, setComment] = useState('')
  const [orderId, setOrderId] = useState('')
  const [photos, setPhotos] = useState<File[]>([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState('')

  const availableOrders = useMemo(
    () => eligibleOrders.filter(order => !usedOrderIds.includes(order.id)),
    [eligibleOrders, usedOrderIds],
  )

  const loadReviews = async () => {
    const { data } = await supabase.from('product_reviews')
      .select('id, rating, comment, images, created_at, user_id')
      .eq('product_id', productId).eq('status', 'approved')
      .order('created_at', { ascending: false })
    setReviews((data ?? []) as ProductReview[])
  }

  useEffect(() => {
    let alive = true
    const load = async () => {
      setLoading(true)
      const { data: reviewData } = await supabase.from('product_reviews')
        .select('id, rating, comment, images, created_at, user_id')
        .eq('product_id', productId).eq('status', 'approved')
        .order('created_at', { ascending: false })
      if (!alive) return
      setReviews((reviewData ?? []) as ProductReview[])

      if (accountUser?.id) {
        const { data: orders } = await supabase.from('orders')
          .select('id, order_number, items, status, delivery_status')
          .eq('user_id', accountUser.id)
          .or('status.eq.Завершён,delivery_status.eq.Доставлен')
          .order('created_at', { ascending: false })
        if (!alive) return
        const eligible = (orders ?? []).filter((order: any) =>
          Array.isArray(order.items) && order.items.some((item: any) => String(item.product_id) === productId),
        ).map((order: any) => ({ id: order.id, order_number: order.order_number }))
        setEligibleOrders(eligible)
        if (eligible.length) {
          const { data: used } = await supabase.from('product_reviews')
            .select('order_id').eq('product_id', productId).eq('user_id', accountUser.id)
            .in('order_id', eligible.map(order => order.id))
          if (!alive) return
          setUsedOrderIds((used ?? []).map((item: any) => item.order_id))
        }
      } else {
        setEligibleOrders([])
        setUsedOrderIds([])
      }
      setLoading(false)
    }
    void load()
    return () => { alive = false }
  }, [productId, accountUser?.id])

  const submitReview = async (event: React.FormEvent) => {
    event.preventDefault()
    if (!accountUser?.id) { setMessage('Войди в аккаунт, чтобы оставить отзыв.'); return }
    if (!orderId) { setMessage('Выбери полученный заказ.'); return }
    if (comment.trim().length < 5) { setMessage('Напиши отзыв минимум из 5 символов.'); return }
    if (photos.length > 3 || photos.some(file => file.size > 5 * 1024 * 1024)) {
      setMessage('Можно добавить до 3 фотографий размером не более 5 МБ каждая.')
      return
    }

    setSaving(true)
    setMessage('')
    const imageUrls: string[] = []
    for (const file of photos) {
      const extension = file.name.split('.').pop()?.toLowerCase().replace(/[^a-z0-9]/g, '') || 'jpg'
      const path = `${accountUser.id}/${crypto.randomUUID()}.${extension}`
      const { error: uploadError } = await supabase.storage.from('review-images')
        .upload(path, file, { upsert: false, contentType: file.type })
      if (uploadError) {
        setSaving(false)
        setMessage('Не удалось загрузить фото: ' + uploadError.message)
        return
      }
      imageUrls.push(supabase.storage.from('review-images').getPublicUrl(path).data.publicUrl)
    }

    const { error } = await supabase.from('product_reviews').insert({
      product_id: productId,
      order_id: orderId,
      user_id: accountUser.id,
      rating,
      comment: comment.trim(),
      images: imageUrls,
      status: 'pending',
    })
    setSaving(false)
    if (error) {
      setMessage(error.code === '23505' ? 'Для этого заказа отзыв уже отправлен.' : 'Не удалось отправить отзыв: ' + error.message)
      return
    }
    setMessage('Отзыв отправлен на модерацию. После проверки он появится на странице товара.')
    setComment('')
    setPhotos([])
    setOrderId('')
    setUsedOrderIds(current => [...current, orderId])
  }

  const average = reviews.length
    ? (reviews.reduce((sum, review) => sum + review.rating, 0) / reviews.length).toFixed(1)
    : '—'

  return (
    <section className="product-reviews">
      <div className="reviews-heading">
        <div><span className="eyebrow">CUSTOMER FEEDBACK</span><h3>ОТЗЫВЫ О ТОВАРЕ</h3></div>
        <div className="reviews-rating"><strong>{average}</strong><span>★</span><small>{reviews.length} отзывов</small></div>
      </div>

      {loading ? <p className="reviews-muted">ЗАГРУЗКА ОТЗЫВОВ...</p> : reviews.length ? (
        <div className="reviews-list">
          {reviews.map(review => (
            <article className="review-card" key={review.id}>
              <div className="review-card-top"><span className="review-stars">{stars(review.rating)}</span><time>{new Date(review.created_at).toLocaleDateString('ru-RU')}</time></div>
              <p>{review.comment}</p>
              {!!review.images?.length && <div className="review-photos">{review.images.map((url, index) => <a key={url} href={url} target="_blank" rel="noreferrer"><img src={url} alt={`Фото к отзыву ${index + 1}`} /></a>)}</div>}
            </article>
          ))}
        </div>
      ) : <p className="reviews-muted">Пока нет опубликованных отзывов. Будь первым!</p>}

      <div className="review-form-wrap">
        <h4>ОСТАВИТЬ ОТЗЫВ</h4>
        {!accountUser ? <p className="reviews-muted">Войди в личный кабинет, чтобы оставить отзыв после покупки.</p>
          : loading ? <p className="reviews-muted">Проверяем ваши заказы...</p>
          : availableOrders.length ? (
            <form className="review-form" onSubmit={submitReview}>
              <label>ПОЛУЧЕННЫЙ ЗАКАЗ
                <select value={orderId} onChange={event => setOrderId(event.target.value)} required>
                  <option value="">Выбери заказ</option>
                  {availableOrders.map(order => <option key={order.id} value={order.id}>{order.order_number}</option>)}
                </select>
              </label>
              <div className="review-rate"><span>ОЦЕНКА</span><div>{[1,2,3,4,5].map(value => <button type="button" key={value} aria-label={`${value} из 5`} className={value <= rating ? 'review-star active' : 'review-star'} onClick={() => setRating(value)}>★</button>)}</div></div>
              <label>ТЕКСТ ОТЗЫВА<textarea value={comment} onChange={event => setComment(event.target.value)} rows={4} minLength={5} maxLength={1500} placeholder="Расскажи о товаре и своём опыте..." required /></label>
              <label>ФОТО (ДО 3 ШТУК, 5 МБ КАЖДОЕ)<input type="file" accept="image/png,image/jpeg,image/webp" multiple onChange={event => setPhotos(Array.from(event.target.files ?? []).slice(0,3))} /></label>
              {photos.length > 0 && <small className="reviews-muted">Выбрано фотографий: {photos.length}</small>}
              {message && <p className="review-message">{message}</p>}
              <button className="primary-button" type="submit" disabled={saving}>{saving ? 'ОТПРАВКА...' : 'ОТПРАВИТЬ НА МОДЕРАЦИЮ'}</button>
            </form>
          ) : eligibleOrders.length ? <p className="reviews-muted">Вы уже оставили отзыв по всем полученным заказам с этим товаром.</p>
            : <p className="reviews-muted">Оставить отзыв можно после того, как заказ будет отмечен как «Завершён» или доставка — «Доставлен».</p>}
        {message && !availableOrders.length && <p className="review-message">{message}</p>}
      </div>
    </section>
  )
}

export function ReviewModeration({ products, onMessage }: { products: any[]; onMessage: (message: string) => void }) {
  const [reviews, setReviews] = useState<any[]>([])
  const [loading, setLoading] = useState(false)

  const load = async () => {
    setLoading(true)
    const { data, error } = await supabase.from('product_reviews')
      .select('*').order('created_at', { ascending: false })
    if (error) onMessage('Не удалось загрузить отзывы: ' + error.message)
    else setReviews(data ?? [])
    setLoading(false)
  }

  useEffect(() => { void load() }, [])

  const setStatus = async (review: any, status: 'approved' | 'rejected') => {
    const { error } = await supabase.from('product_reviews').update({ status }).eq('id', review.id)
    if (error) onMessage('Не удалось обновить отзыв: ' + error.message)
    else {
      setReviews(current => current.map(item => item.id === review.id ? { ...item, status } : item))
      onMessage(status === 'approved' ? 'Отзыв опубликован.' : 'Отзыв отклонён.')
    }
  }

  const remove = async (review: any) => {
    if (!window.confirm('Удалить этот отзыв?')) return
    const { error } = await supabase.from('product_reviews').delete().eq('id', review.id)
    if (error) onMessage('Не удалось удалить отзыв: ' + error.message)
    else { setReviews(current => current.filter(item => item.id !== review.id)); onMessage('Отзыв удалён.') }
  }

  return (
    <section id="admin-reviews" className="admin-list-section">
      <div className="admin-list-heading"><div><span className="admin-kicker">CUSTOMER FEEDBACK</span><h2>ОТЗЫВЫ ({reviews.length})</h2></div><button className="admin-quiet" type="button" onClick={load} disabled={loading}>{loading ? 'ЗАГРУЗКА...' : 'ОБНОВИТЬ'}</button></div>
      {loading ? <p className="admin-muted">ЗАГРУЗКА ОТЗЫВОВ...</p> : reviews.length ? <div className="admin-order-list">
        {reviews.map(review => {
          const product = products.find(item => item.id === review.product_id)
          return <article className="admin-order-card" key={review.id}>
            <div className="admin-order-top"><div><span className="admin-kicker">{product?.name || 'ТОВАР УДАЛЁН'} · {new Date(review.created_at).toLocaleString('ru-RU')}</span><h3>{stars(Number(review.rating))} · {review.rating}/5</h3><p>Покупатель: {review.user_id}</p></div><strong>{review.status === 'approved' ? 'ОПУБЛИКОВАН' : review.status === 'rejected' ? 'ОТКЛОНЁН' : 'ОЖИДАЕТ'}</strong></div>
            <p>{review.comment}</p>
            {!!review.images?.length && <div className="review-photos">{review.images.map((url: string, index: number) => <a key={url} href={url} target="_blank" rel="noreferrer"><img src={url} alt={`Фото отзыва ${index + 1}`} /></a>)}</div>}
            <div className="admin-form-actions">{review.status !== 'approved' && <button className="admin-primary" type="button" onClick={() => void setStatus(review, 'approved')}>ОПУБЛИКОВАТЬ</button>}{review.status !== 'rejected' && <button className="admin-quiet" type="button" onClick={() => void setStatus(review, 'rejected')}>ОТКЛОНИТЬ</button>}<button className="admin-quiet" type="button" onClick={() => void remove(review)}>УДАЛИТЬ</button></div>
          </article>
        })}
      </div> : <p className="admin-muted">Отзывов пока нет.</p>}
    </section>
  )
}
