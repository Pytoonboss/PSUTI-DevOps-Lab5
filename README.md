# Лабораторная работа №5 — Вариант 15

Веб-интерфейс для генерации случайных артистов, площадок и событий в учебной базе Казани.

## Возможности

- настройка количества артистов, площадок и событий;
- настройка диапазона дат для мероприятий;
- настройка минимальной и максимальной цены билета;
- создание артистов и площадок через Kazan Events API;
- массовое создание мероприятий пакетами не более 200 операций;
- отображение процента выполнения и количества созданных записей каждого типа;
- проверка доступности backend при открытии страницы.

## Архитектура

- **Frontend:** React + Vite.
- **Web server:** NGINX, раздаёт frontend и проксирует API-запросы.
- **Backend:** готовый образ `ghcr.io/nelkor/kazan-events`.
- **Database:** PostgreSQL 17 + PostGIS 3.6.
- **Orchestration:** Docker Compose.

Backend не переписывается. Frontend обращается к нему по относительным адресам `/api/v1/...` через NGINX.

## Запуск

Требуются установленный Docker Desktop (или Docker Engine с Docker Compose) и доступ к интернету для первого скачивания образов и npm-зависимостей при сборке frontend.

1. При необходимости скопируйте `.env.example` в `.env` и измените значения переменных.
2. В корневой папке проекта выполните:

   ```bash
   docker compose up -d --build
   ```

3. Откройте в браузере: <http://localhost:8080>.
4. Укажите количество записей, диапазоны дат и цен, затем нажмите «Запустить генерацию».

При первом запуске backend применит миграции к PostgreSQL. В `compose.yml` указано `SEED_MODE=empty`, поэтому генерация начинается с пустого каталога.

## Полезные команды

Посмотреть состояние контейнеров:

```bash
docker compose ps
```

Посмотреть логи:

```bash
docker compose logs -f
```

Посмотреть логи backend:

```bash
docker compose logs -f backend
```

Остановить контейнеры, сохранив данные базы:

```bash
docker compose down
```

Остановить контейнеры и удалить том базы данных (все созданные записи будут удалены):

```bash
docker compose down -v
```

## Проверка backend

Через NGINX доступны служебные адреса:

- <http://localhost:8080/health/ready> — готовность backend и базы данных;
- <http://localhost:8080/docs> — Swagger UI;
- <http://localhost:8080/openapi.json> — OpenAPI-схема.

## Структура проекта

```text
.
├── compose.yml
├── README.md
├── .env.example
└── frontend/
    ├── Dockerfile
    ├── nginx.conf
    ├── package.json
    ├── index.html
    └── src/
        ├── App.jsx
        ├── main.jsx
        └── style.css
```
