import React, { useEffect, useMemo, useState } from 'react';

const GENRES = [
  { code: 'concert', label: 'Концерт' },
  { code: 'theatre', label: 'Театр' },
  { code: 'standup', label: 'Стендап' },
  { code: 'lecture', label: 'Лекция' },
  { code: 'exhibition', label: 'Выставка' },
  { code: 'festival', label: 'Фестиваль' },
  { code: 'cinema', label: 'Кино' },
  { code: 'workshop', label: 'Мастер-класс' },
  { code: 'excursion', label: 'Экскурсия' },
];

const DISTRICTS = ['AVIA', 'VAH', 'KIR', 'MOS', 'NSAV', 'PRIV', 'SOV'];
const STREETS = [
  'улица Баумана',
  'улица Петербургская',
  'улица Кремлёвская',
  'улица Татарстан',
  'улица Декабристов',
  'проспект Победы',
  'улица Чистопольская',
  'улица Университетская',
  'улица Карла Маркса',
];
const ARTIST_WORDS = [
  'Северный ветер',
  'Городской ритм',
  'Новые голоса',
  'Лунный свет',
  'Тихий океан',
  'Красная нить',
  'Большая сцена',
  'Звуки города',
  'Пятый сезон',
  'Свободный полёт',
];
const EVENT_WORDS = [
  'Большой музыкальный вечер',
  'Открытая городская сцена',
  'Вечер новых имён',
  'Фестиваль впечатлений',
  'Творческая встреча',
  'Городской праздник',
  'Культурный четверг',
  'Вечернее представление',
  'Музыка без границ',
  'Встреча с искусством',
];

function pad2(value) {
  return String(value).padStart(2, '0');
}

function localDateString(date) {
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
}

function makeInitialSettings() {
  const today = new Date();
  const later = new Date(today);
  later.setDate(later.getDate() + 30);
  return {
    artists: 5,
    venues: 3,
    events: 20,
    dateFrom: localDateString(today),
    dateTo: localDateString(later),
    priceMin: 500,
    priceMax: 5000,
  };
}

function randomInt(min, max) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function choose(items) {
  return items[randomInt(0, items.length - 1)];
}

function makeRandomStart(from, to) {
  const start = new Date(`${from}T00:00:00`);
  const end = new Date(`${to}T23:59:59`);
  const value = new Date(start.getTime() + Math.random() * (end.getTime() - start.getTime()));
  return value;
}

async function requestJson(path, options = {}) {
  const response = await fetch(path, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    },
  });

  let data = null;
  const responseText = await response.text();
  if (responseText) {
    try {
      data = JSON.parse(responseText);
    } catch {
      data = { message: responseText };
    }
  }

  if (!response.ok) {
    const serverMessage = data?.error?.message || data?.detail || data?.message;
    throw new Error(serverMessage || `Ошибка HTTP ${response.status}`);
  }
  return data;
}

function App() {
  const [settings, setSettings] = useState(makeInitialSettings);
  const [isRunning, setIsRunning] = useState(false);
  const [connection, setConnection] = useState('checking');
  const [status, setStatus] = useState('Готово к запуску');
  const [error, setError] = useState('');
  const [progress, setProgress] = useState(0);
  const [total, setTotal] = useState(0);
  const [created, setCreated] = useState({ artists: 0, venues: 0, events: 0 });

  const percent = useMemo(
    () => (total > 0 ? Math.round((progress / total) * 100) : 0),
    [progress, total],
  );

  useEffect(() => {
    let isMounted = true;
    requestJson('/api/v1/meta')
      .then(() => {
        if (isMounted) setConnection('connected');
      })
      .catch(() => {
        if (isMounted) setConnection('disconnected');
      });
    return () => {
      isMounted = false;
    };
  }, []);

  function updateSetting(name, value) {
    setSettings((current) => ({ ...current, [name]: value }));
  }

  function validateSettings() {
    const values = {
      artists: Number(settings.artists),
      venues: Number(settings.venues),
      events: Number(settings.events),
      priceMin: Number(settings.priceMin),
      priceMax: Number(settings.priceMax),
    };

    if (![values.artists, values.venues, values.events].every(Number.isInteger)) {
      throw new Error('Количество записей должно быть целым числом.');
    }
    if (values.artists < 0 || values.artists > 100) {
      throw new Error('Количество артистов должно быть от 0 до 100.');
    }
    if (values.venues < 0 || values.venues > 100) {
      throw new Error('Количество площадок должно быть от 0 до 100.');
    }
    if (values.events < 0 || values.events > 1000) {
      throw new Error('Количество событий должно быть от 0 до 1000.');
    }
    if (values.events > 0 && (values.artists === 0 || values.venues === 0)) {
      throw new Error('Для создания событий нужно создать хотя бы одного артиста и одну площадку.');
    }
    if (values.artists + values.venues + values.events === 0) {
      throw new Error('Укажи количество хотя бы одного типа записей.');
    }
    if (!settings.dateFrom || !settings.dateTo || settings.dateFrom > settings.dateTo) {
      throw new Error('Проверь диапазон дат: дата начала не должна быть позже даты окончания.');
    }
    if (!Number.isInteger(values.priceMin) || !Number.isInteger(values.priceMax)) {
      throw new Error('Цена должна быть целым числом в рублях.');
    }
    if (values.priceMin < 0 || values.priceMax < values.priceMin) {
      throw new Error('Проверь диапазон цен: максимум должен быть не меньше минимума.');
    }
    return values;
  }

  async function startGeneration(event) {
    event.preventDefault();
    if (isRunning) return;

    setError('');
    let values;
    try {
      values = validateSettings();
    } catch (validationError) {
      setError(validationError.message);
      return;
    }

    const workTotal = values.artists + values.venues + values.events;
    setIsRunning(true);
    setConnection('checking');
    setStatus('Проверяем подключение к backend…');
    setProgress(0);
    setTotal(workTotal);
    setCreated({ artists: 0, venues: 0, events: 0 });

    let completed = 0;
    const artists = [];
    const venues = [];

    const markDone = () => {
      completed += 1;
      setProgress(completed);
    };

    try {
      await requestJson('/api/v1/meta');
      setConnection('connected');

      for (let index = 0; index < values.artists; index += 1) {
        setStatus(`Создаём артистов: ${index + 1} из ${values.artists}`);
        const genre = choose(GENRES);
        const artist = await requestJson('/api/v1/artists', {
          method: 'POST',
          body: JSON.stringify({
            name: `${choose(ARTIST_WORDS)} ${index + 1} (${Date.now().toString().slice(-4)})`,
            description: 'Тестовая запись, созданная генератором лабораторной работы №5.',
            primary_genre_code: genre.code,
          }),
        });
        artists.push(artist);
        setCreated((current) => ({ ...current, artists: current.artists + 1 }));
        markDone();
      }

      for (let index = 0; index < values.venues; index += 1) {
        setStatus(`Создаём площадки: ${index + 1} из ${values.venues}`);
        const street = choose(STREETS);
        const house = String(randomInt(1, 120));
        const venue = await requestJson('/api/v1/venues', {
          method: 'POST',
          body: JSON.stringify({
            name: `Площадка ${index + 1} — ${choose(['Сцена', 'Арт-пространство', 'Концертный зал', 'Культурный центр'])}`,
            city: 'Казань',
            district_code: choose(DISTRICTS),
            street,
            house,
            formatted_address: `Казань, ${street}, ${house}`,
            capacity: randomInt(150, 2500),
            description: 'Тестовая площадка, созданная генератором лабораторной работы №5.',
          }),
        });
        venues.push(venue);
        setCreated((current) => ({ ...current, venues: current.venues + 1 }));
        markDone();
      }

      const operations = [];
      for (let index = 0; index < values.events; index += 1) {
        const artist = choose(artists);
        const venue = choose(venues);
        const startsAt = makeRandomStart(settings.dateFrom, settings.dateTo);
        const endsAt = new Date(startsAt.getTime() + randomInt(1, 3) * 60 * 60 * 1000);
        const genre = choose(GENRES);

        operations.push({
          op: 'create',
          fields: {
            title: `${choose(EVENT_WORDS)} №${index + 1}`,
            description: 'Тестовое мероприятие, созданное генератором лабораторной работы №5.',
            artist_id: artist.id,
            venue_id: venue.id,
            genre_code: genre.code,
            starts_at: startsAt.toISOString(),
            ends_at: endsAt.toISOString(),
            price_rub: randomInt(values.priceMin, values.priceMax),
            age_rating: choose([0, 6, 12, 16, 18]),
            ticket_quota: randomInt(1, venue.capacity),
            status: 'published',
          },
        });
      }

      for (let offset = 0; offset < operations.length; offset += 200) {
        const batch = operations.slice(offset, offset + 200);
        setStatus(`Создаём события: ${Math.min(offset + batch.length, values.events)} из ${values.events}`);
        const result = await requestJson('/api/v1/events/bulk', {
          method: 'POST',
          headers: { 'Idempotency-Key': crypto.randomUUID() },
          body: JSON.stringify({ dry_run: false, operations: batch }),
        });
        const batchCreated = Number.isInteger(result?.created) ? result.created : batch.length;
        setCreated((current) => ({ ...current, events: current.events + batchCreated }));
        completed += batch.length;
        setProgress(completed);
      }

      setStatus('Генерация успешно завершена');
      setConnection('connected');
    } catch (generationError) {
      setError(generationError.message || 'Не удалось выполнить генерацию.');
      setStatus('Генерация остановлена из-за ошибки');
      setConnection('disconnected');
    } finally {
      setIsRunning(false);
    }
  }

  return (
    <main className="page-shell">
      <header className="topbar">
        <div className="brand-mark">К</div>
        <div>
          <p className="eyebrow">PSUTI · DEVOPS · LAB 05</p>
          <h1>Генератор событий Казани</h1>
        </div>
        <div className={`connection connection--${connection}`}>
          <span className="connection-dot" />
          {connection === 'connected' ? 'Backend подключён' : connection === 'checking' ? 'Проверка backend' : 'Backend недоступен'}
        </div>
      </header>

      <section className="intro-card">
        <div>
          <p className="eyebrow">ВАРИАНТ 15</p>
          <h2>Заполнение базы случайными данными</h2>
          <p className="intro-text">
            Настрой количество артистов, площадок и событий, задай диапазоны дат и цен,
            затем запусти генерацию. Прогресс и результат будут показаны ниже.
          </p>
        </div>
        <div className="intro-symbol" aria-hidden="true">✦</div>
      </section>

      <form className="workspace" onSubmit={startGeneration}>
        <section className="panel settings-panel">
          <div className="panel-heading">
            <div>
              <p className="eyebrow">ШАГ 01</p>
              <h2>Параметры генерации</h2>
            </div>
            <span className="panel-icon">⚙</span>
          </div>

          <div className="field-group">
            <h3>Количество записей</h3>
            <div className="number-grid">
              <label className="field-card">
                <span className="field-label">Артисты</span>
                <input type="number" min="0" max="100" value={settings.artists} disabled={isRunning}
                  onChange={(e) => updateSetting('artists', e.target.value)} />
                <span className="field-hint">От 0 до 100</span>
              </label>
              <label className="field-card">
                <span className="field-label">Площадки</span>
                <input type="number" min="0" max="100" value={settings.venues} disabled={isRunning}
                  onChange={(e) => updateSetting('venues', e.target.value)} />
                <span className="field-hint">От 0 до 100</span>
              </label>
              <label className="field-card">
                <span className="field-label">События</span>
                <input type="number" min="0" max="1000" value={settings.events} disabled={isRunning}
                  onChange={(e) => updateSetting('events', e.target.value)} />
                <span className="field-hint">От 0 до 1000</span>
              </label>
            </div>
          </div>

          <div className="field-group">
            <h3>Диапазон дат</h3>
            <div className="two-columns">
              <label className="input-field">
                <span>Дата начала</span>
                <input type="date" value={settings.dateFrom} disabled={isRunning}
                  onChange={(e) => updateSetting('dateFrom', e.target.value)} />
              </label>
              <label className="input-field">
                <span>Дата окончания</span>
                <input type="date" value={settings.dateTo} disabled={isRunning}
                  onChange={(e) => updateSetting('dateTo', e.target.value)} />
              </label>
            </div>
          </div>

          <div className="field-group">
            <h3>Диапазон цен, ₽</h3>
            <div className="two-columns">
              <label className="input-field">
                <span>Минимальная цена</span>
                <input type="number" min="0" step="1" value={settings.priceMin} disabled={isRunning}
                  onChange={(e) => updateSetting('priceMin', e.target.value)} />
              </label>
              <label className="input-field">
                <span>Максимальная цена</span>
                <input type="number" min="0" step="1" value={settings.priceMax} disabled={isRunning}
                  onChange={(e) => updateSetting('priceMax', e.target.value)} />
              </label>
            </div>
          </div>

          <div className="form-actions">
            <p className="helper-text">События создаются после артистов и площадок, чтобы получить их реальные ID из API.</p>
            <button className="primary-button" type="submit" disabled={isRunning}>
              {isRunning ? <><span className="spinner" /> Выполняется…</> : 'Запустить генерацию'}
            </button>
          </div>
        </section>

        <section className="panel progress-panel">
          <div className="panel-heading">
            <div>
              <p className="eyebrow">ШАГ 02</p>
              <h2>Ход выполнения</h2>
            </div>
            <span className="panel-icon">↗</span>
          </div>

          <div className="progress-topline">
            <span className="status-text">{status}</span>
            <strong>{percent}%</strong>
          </div>
          <div className="progress-track" role="progressbar" aria-valuenow={progress} aria-valuemin="0" aria-valuemax={total}>
            <div className="progress-fill" style={{ width: `${percent}%` }} />
          </div>
          <p className="progress-caption">Обработано {progress} из {total} запланированных записей</p>

          <div className="metrics-grid">
            <div className="metric-card metric-card--artists">
              <span className="metric-icon">♫</span>
              <span className="metric-label">Артисты</span>
              <strong>{created.artists}</strong>
              <small>создано</small>
            </div>
            <div className="metric-card metric-card--venues">
              <span className="metric-icon">⌖</span>
              <span className="metric-label">Площадки</span>
              <strong>{created.venues}</strong>
              <small>создано</small>
            </div>
            <div className="metric-card metric-card--events">
              <span className="metric-icon">▦</span>
              <span className="metric-label">События</span>
              <strong>{created.events}</strong>
              <small>создано</small>
            </div>
          </div>

          <div className="result-line">
            <span>Всего создано за запуск</span>
            <strong>{created.artists + created.venues + created.events}</strong>
          </div>

          {error && <div className="error-box" role="alert"><strong>Ошибка:</strong> {error}</div>}
          {!error && percent === 100 && total > 0 && !isRunning && (
            <div className="success-box">Готово! Все запланированные записи отправлены в базу данных.</div>
          )}
        </section>
      </form>

      <footer className="footer">
        <span>Лабораторная работа №5 · Вариант 15</span>
        <span>Frontend → NGINX → Kazan Events API → PostgreSQL/PostGIS</span>
      </footer>
    </main>
  );
}

export default App;
