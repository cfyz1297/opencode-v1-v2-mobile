# OpenCode Mobile (Android-клиент для OpenCode)

**Русский** | [English](README.md)

Android-клиент для AI-агента [OpenCode](https://github.com/sst/opencode). Подключается к вашему серверу `opencode serve` и позволяет управлять сессиями с телефона: живой чат, подтверждения инструментов, диффы, сабагенты, смена модели и уведомления.

Это форк [dzianisv/opencode-mobile](https://github.com/dzianisv/opencode-mobile), собранный на Expo / React Native. Поддерживает **оба поколения API opencode** — 1.x (V1) и 2.x (V2) — и сам определяет, на каком работает ваш сервер.

**Текущая версия: 0.3.26 (91)**. Ставится поверх 0.3.25. Каждая сборка прогоняет тесты и smoke-тест на Android-эмуляторе.

## Скачать

- **[opencode-mobile-v2.apk](https://github.com/cfyz1297/opencode-v1-v2-mobile/releases/latest/download/opencode-mobile-v2.apk)** (~100 МБ)
- Все релизы: [GitHub Releases](https://github.com/cfyz1297/opencode-v1-v2-mobile/releases)

APK подписан постоянным релизным ключом (начиная с 0.2.9), поэтому новые версии ставятся поверх старых. Если стоит сборка старее 0.2.9 — удалите её один раз.

## Возможности

- **Живой чат**: потоковый текст, рассуждения, вызовы инструментов и диффы в порядке модели
- **Подтверждения и вопросы** — карточками на месте вопроса; в фоне приходят уведомления
- **Сабагенты** с живым статусом и переходом в дочернюю сессию
- **Выбор модели**, избранное, скрытые модели и уровень рассуждений
- **Длинные сессии**: навигатор по сообщениям, постраничная история по запросам (5/10/25/50/Все), сохранение загруженной истории при возврате в приложение
- **Работа свёрнута на один ответ** — раскрываемая строка с таймером и сводкой инструментов
- **Файлы и фото** в запросах, редактирование/откат сообщений, саммари компакции
- **Подключения**: несколько серверов, пароли в Android Keystore, мастер туннелей Cloudflare/ngrok, диагностика подключения
- **Приватность**: без телеметрии и аккаунта, уведомления с фиксированным текстом, биометрическая блокировка, зашифрованная офлайн-история
- **Планшетная и альбомная вёрстка**, необязательное время сообщений в «Настройки → Отображение»

## Сервер для Android в Termux

Парный сервер для Android — **[opencode-termux](https://github.com/cfyz1297/opencode-termux)**: OpenCode 2, собранный под Bionic, поэтому он работает прямо в Termux без glibc, proot и слоёв совместимости. Задуманный сценарий «всё на одном телефоне» — сервер и это приложение на одном устройстве через `127.0.0.1`.

```bash
curl -fsSL https://raw.githubusercontent.com/cfyz1297/opencode-termux/main/install.sh | bash
OPENCODE_SERVER_PASSWORD=вашпароль opencode serve --hostname 0.0.0.0 --port 4096
```

> Репозиторий сервера: **https://github.com/cfyz1297/opencode-termux**

Обновление сервера — `opencode upgrade` или повторный запуск команды установки.

## Подключение к серверу

В приложении выберите **Add Connection** и укажите адрес сервера, логин `opencode` и ваш `OPENCODE_SERVER_PASSWORD`.

### Ноутбук или VPS (opencode 2.x / V2)

```bash
curl -fsSL https://opencode.ai/v2/install | bash
OPENCODE_SERVER_PASSWORD=вашпароль opencode serve --hostname 0.0.0.0 --port 4096
```

Подключайтесь к `http://IP:4096`. Поколение API определяется автоматически; при необходимости его можно задать в **Настройки → Сервер → API сервера** (`v1` или `v2`).

### opencode 1.x / V1

Установите opencode 1.18.x (`npm install -g opencode-ai`) и запустите `opencode serve` как обычно. Тот же APK сам определит `/session` и `/global/event`. Серверы старее 1.18.x не поддерживаются.

### Туннели

Если сервер недоступен напрямую, экран подключения поможет настроить Cloudflare named tunnel или ngrok. Простой `http://` передаёт пароль и переписку без шифрования — используйте loopback, доверенную сеть или HTTPS.

## Чем отличается от оригинала

Форк сохраняет основную идею оригинального приложения — нативный Android-клиент для `opencode serve` — и добавляет:

- **Поддержку V1 и V2** в одном APK с автопереключением (оригинал поддерживает только V1)
- **Независимость от магазинов**: APK распространяется только через GitHub Releases и подписан постоянным ключом
- **Сабагентов** прямо в карточке запуска: живой статус и переход в дочернюю сессию
- **Удобство для длинных сессий**: навигатор по сообщениям, постраничная история, восстановление после обрыва потока
- **Android-дополнения**: мастер туннелей Cloudflare/ngrok, зашифрованная офлайн-история, биометрия, планшетная/альбомная вёрстка, время сообщений
- Свой тест-раннер с порогами покрытия и Android CUA smoke на каждой сборке

### Что вырезано по сравнению с оригиналом

- **Телеметрия**: Sentry и PostHog удалены; приложение не отправляет аналитику и отчёты о падениях
- **Магазины и другие платформы**: нет Google Play, F-Droid, EAS и сборок iOS — только APK из GitHub Releases
- **OpenCode Connect**: waitlist и облачный онбординг отсутствуют
- **OAuth провайдеров**: подключение провайдеров только по API-ключу
- Маркетинговый сайт/документация и метаданные магазинов оригинального проекта в форке не используются

## Сборка и тесты

```bash
git clone https://github.com/cfyz1297/opencode-v1-v2-mobile
cd opencode-v1-v2-mobile
npm install
npm run android          # dev-сборка
npm run check:versions   # сверка package.json / app.json / lockfile / Gradle
npm run typecheck
npm test
npm run test:coverage    # порог покрытия 80 %
```

Релизные APK собирает GitHub Actions на каждый пуш в `main` и на теги `v*`, затем прогоняет smoke-тест на Android-эмуляторе.

## Ссылки

- [opencode-termux](https://github.com/cfyz1297/opencode-termux) — сервер OpenCode 2 для Android / Termux
- [Оригинальный проект](https://github.com/dzianisv/opencode-mobile)
- [OpenCode](https://github.com/sst/opencode)
- [CHANGELOG.ru.md](CHANGELOG.ru.md) — история версий
- [HANDOFF.md](HANDOFF.md) — инженерные заметки

## Лицензия

MIT — см. [LICENSE](LICENSE). Благодарности: [dzianisv/opencode-mobile](https://github.com/dzianisv/opencode-mobile) (оригинал) и [sst/opencode](https://github.com/sst/opencode).
