const express = require('express');
const cors = require('cors');
const bodyParser = require('body-parser');
const sqlite3 = require('sqlite3').verbose();
const bcrypt = require('bcryptjs');
const path = require('path');

const PORT = process.env.PORT || 3000;

const dbPath = path.join(__dirname, '..', 'database', 'vueGet.db');
const db = new sqlite3.Database(dbPath, (err) => {
    if (err) {
        console.error('Ошибка подключения к базе данных:', err.message);
    } else {
        console.log('Подключено к базе данных SQLite');

        // Создание таблиц, если они не существуют
        db.run(`CREATE TABLE IF NOT EXISTS user (
            id INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
            name TEXT,
            login TEXT UNIQUE,
            pass TEXT,
            content TEXT
        )`);

        // Теперь таблица package_archive используется только для хранения ID пакетов из корзины
        // и дополнительной информации о них, если нужно
        db.run(`CREATE TABLE IF NOT EXISTS package_archive (
            id INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
            package_id TEXT UNIQUE,  -- ID пакета из winget
            name TEXT,
            version TEXT,
            publisher TEXT,
            description TEXT,
            tags TEXT
        )`);

        // Создание таблицы для корзины пользователей (хранение выбранных пакетов)
        db.run(`CREATE TABLE IF NOT EXISTS user_cart (
            id INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
            user_id INTEGER,
            package_id TEXT,  -- ID пакета из winget
            FOREIGN KEY (user_id) REFERENCES user(id)
        )`);
    }
});

const app = express();

app.use(cors({
    origin: '*',
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Origin', 'X-Requested-With', 'Content-Type', 'Accept', 'Authorization']
}));
app.use(bodyParser.json());

app.use((req, res, next) => {
    if (req.method === 'OPTIONS') {
        res.header('Access-Control-Allow-Origin', '*');
        res.header('Access-Control-Allow-Headers', 'Origin, X-Requested-With, Content-Type, Accept, Authorization');
        res.header('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
        res.sendStatus(200);
    } else {
        next();
    }
});

const parseTags = (tagsStr) => {
    if (!tagsStr) return [];
    return tagsStr.split(',').map(tag => tag.trim()).filter(tag => tag);
};

app.get('/api/packages/search', async (req, res) => {
    const { query } = req.query;

    try {
        let packages = [];

        if (!query) {
            // Если поисковый запрос пустой, возвращаем популярные пакеты (первые 50)
            // Используем популярный запрос, чтобы получить какие-то результаты
            const response = await fetch('https://api.winget.run/v1/search?q=*');

            if (!response.ok) {
                // Если звездочка не работает, пробуем альтернативный запрос
                if (response.status === 400) {
                    const fallbackResponse = await fetch('https://api.winget.run/v1/search?q=Microsoft');
                    if (!fallbackResponse.ok) {
                        throw new Error(`HTTP error! status: ${fallbackResponse.status}`);
                    }
                    const fallbackPackages = await fallbackResponse.json();
                    packages = Array.isArray(fallbackPackages) ? fallbackPackages.slice(0, 50) : fallbackPackages;
                } else {
                    throw new Error(`HTTP error! status: ${response.status}`);
                }
            } else {
                const allPackages = await response.json();
                packages = Array.isArray(allPackages) ? allPackages.slice(0, 50) : allPackages; // Ограничиваем количество
            }
        } else {
            // Запрос к winget-run API для поиска пакетов
            const response = await fetch(`https://api.winget.run/v1/search?q=${encodeURIComponent(query)}`);

            if (!response.ok) {
                throw new Error(`HTTP error! status: ${response.status}`);
            }

            packages = await response.json();
        }

        // Преобразуем полученные данные к нужному формату
        const formattedPackages = Array.isArray(packages) ?
            packages.map(pkg => ({
                id: pkg.Id,
                name: pkg.Name,
                version: pkg.Version || 'N/A',
                publisher: pkg.Publisher || 'N/A',
                description: pkg.Description || 'No description available',
                tags: pkg.Tags || []
            })) : [];

        res.json(formattedPackages);
    } catch (error) {
        console.error('Ошибка при получении пакетов через API:', error.message);
        res.status(500).json({ success: false, error: 'Ошибка при получении пакетов' });
    }
});

// Маршрут для получения всех пакетов через API (например, для отображения на главной странице)
app.get('/api/packages', async (req, res) => {
    try {
        let packages = [];

        // Делаем "популярный" поиск, чтобы получить какие-то результаты
        const response = await fetch('https://api.winget.run/v1/search?q=*');

        if (!response.ok) {
            // Если звездочка не работает, пробуем альтернативный запрос
            if (response.status === 400) {
                const fallbackResponse = await fetch('https://api.winget.run/v1/search?q=Microsoft');
                if (!fallbackResponse.ok) {
                    throw new Error(`HTTP error! status: ${fallbackResponse.status}`);
                }
                const fallbackPackages = await fallbackResponse.json();
                packages = Array.isArray(fallbackPackages) ? fallbackPackages.slice(0, 50) : fallbackPackages;
            } else {
                throw new Error(`HTTP error! status: ${response.status}`);
            }
        } else {
            packages = await response.json();
            // Ограничиваем количество пакетов, чтобы не перегружать страницу
            packages = Array.isArray(packages) ? packages.slice(0, 50) : packages; // Показываем только первые 50 пакетов
        }

        // Преобразуем полученные данные к нужному формату
        const formattedPackages = Array.isArray(packages) ?
            packages.map(pkg => ({
                id: pkg.Id,
                name: pkg.Name,
                version: pkg.Version || 'N/A',
                publisher: pkg.Publisher || 'N/A',
                description: pkg.Description || 'No description available',
                tags: pkg.Tags || []
            })) : [];

        res.json(formattedPackages);
    } catch (error) {
        console.error('Ошибка при получении всех пакетов через API:', error.message);
        res.status(500).json({ success: false, error: 'Ошибка при получении пакетов' });
    }
});

// Маршрут для получения пакета по ID через внешнее API
app.get('/api/packages/:id', async (req, res) => {
    const packageId = req.params.id;

    try {
        // Запрос к winget-run API для получения информации о конкретном пакете
        const response = await fetch(`https://api.winget.run/v1/packages/${encodeURIComponent(packageId)}`);

        if (!response.ok) {
            if (response.status === 404) {
                return res.status(404).json({ success: false, error: 'Пакет не найден' });
            }
            throw new Error(`HTTP error! status: ${response.status}`);
        }

        const pkg = await response.json();

        // Преобразуем данные к нужному формату
        const formattedPackage = {
            id: pkg.Id,
            name: pkg.Name,
            version: pkg.Version || 'N/A',
            publisher: pkg.Publisher || 'N/A',
            description: pkg.Description || 'No description available',
            tags: pkg.Tags || []
        };

        res.json(formattedPackage);
    } catch (error) {
        console.error('Ошибка при получении пакета через API:', error.message);
        res.status(500).json({ success: false, error: 'Ошибка при получении пакета' });
    }
});

app.get('/api/cart/:userId', (req, res) => {
    const userId = req.params.userId;

    // Сначала получаем ID пакетов из корзины пользователя
    const sql = 'SELECT package_id FROM user_cart WHERE user_id = ?';
    db.all(sql, [userId], async (err, rows) => {
        if (err) {
            console.error('Ошибка при получении корзины:', err.message);
            res.status(500).json({ success: false, error: 'Внутренняя ошибка сервера' });
            return;
        }

        if (rows.length === 0) {
            // Если корзина пуста, возвращаем пустой массив
            return res.json({ success: true, cart: [] });
        }

        // Получаем ID пакетов
        const packageIds = rows.map(row => row.package_id);
        const cartItems = [];

        try {
            // Запрашиваем информацию о каждом пакете через API
            for (const packageId of packageIds) {
                try {
                    const response = await fetch(`https://api.winget.run/v1/packages/${encodeURIComponent(packageId)}`);

                    if (response.ok) {
                        const pkg = await response.json();

                        // Преобразуем данные к нужному формату
                        const formattedPackage = {
                            id: pkg.Id,
                            name: pkg.Name,
                            version: pkg.Version || 'N/A',
                            publisher: pkg.Publisher || 'N/A',
                            description: pkg.Description || 'No description available',
                            tags: pkg.Tags || []
                        };

                        cartItems.push(formattedPackage);
                    } else if (response.status !== 404) {
                        // Логируем ошибку, но продолжаем обработку других пакетов
                        console.error(`Ошибка при получении пакета ${packageId}:`, response.status);
                    }
                } catch (error) {
                    console.error(`Ошибка при запросе пакета ${packageId}:`, error.message);
                }
            }

            res.json({ success: true, cart: cartItems });
        } catch (error) {
            console.error('Ошибка при получении информации о пакетах из корзины:', error.message);
            res.status(500).json({ success: false, error: 'Внутренняя ошибка сервера' });
        }
    });
});

app.post('/api/cart/add', async (req, res) => {
    const { userId, packageId } = req.body;

    if (!userId || !packageId) {
        return res.status(400).json({ success: false, error: 'Необходимо указать userId и packageId' });
    }

    try {
        // Проверяем, существует ли пакет в API
        const response = await fetch(`https://api.winget.run/v1/packages/${encodeURIComponent(packageId)}`);

        if (!response.ok) {
            if (response.status === 404) {
                return res.status(404).json({ success: false, error: 'Пакет не найден в репозитории winget' });
            }
            throw new Error(`HTTP error! status: ${response.status}`);
        }

        // Проверяем, нет ли уже этого пакета в корзине
        const checkSql = 'SELECT id FROM user_cart WHERE user_id = ? AND package_id = ?';
        db.get(checkSql, [userId, packageId], (err, existing) => {
            if (err) {
                console.error('Ошибка при проверке корзины:', err.message);
                return res.status(500).json({ success: false, error: 'Внутренняя ошибка сервера' });
            }

            if (existing) {
                return res.status(409).json({ success: false, error: 'Пакет уже находится в корзине' });
            }

            // Добавляем пакет в корзину
            const insertSql = 'INSERT INTO user_cart (user_id, package_id) VALUES (?, ?)';
            db.run(insertSql, [userId, packageId], function(err) {
                if (err) {
                    console.error('Ошибка при добавлении в корзину:', err.message);
                    return res.status(500).json({ success: false, error: 'Внутренняя ошибка сервера' });
                }

                res.json({ success: true, message: 'Пакет успешно добавлен в корзину', cartId: this.lastID });
            });
        });
    } catch (error) {
        console.error('Ошибка при добавлении пакета в корзину:', error.message);
        res.status(500).json({ success: false, error: 'Внутренняя ошибка сервера' });
    }
});

app.delete('/api/cart/remove', (req, res) => {
    const { userId, packageId } = req.body;

    if (!userId || !packageId) {
        return res.status(400).json({ success: false, error: 'Необходимо указать userId и packageId' });
    }

    const deleteSql = 'DELETE FROM user_cart WHERE user_id = ? AND package_id = ?';
    db.run(deleteSql, [userId, packageId], function(err) {
        if (err) {
            console.error('Ошибка при удалении из корзины:', err.message);
            return res.status(500).json({ success: false, error: 'Внутренняя ошибка сервера' });
        }

        if (this.changes === 0) {
            return res.status(404).json({ success: false, error: 'Пакет не найден в корзине' });
        }

        res.json({ success: true, message: 'Пакет успешно удален из корзины' });
    });
});

app.post('/register', (req, res) => {
    const { login, password, name, content } = req.body;

    if (!login || !password) {
        return res.status(400).json({ success: false, message: 'Логин и пароль обязательны' });
    }

    bcrypt.hash(password, 10, (err, hashedPassword) => {
        if (err) {
            console.error('Ошибка при хешировании пароля:', err.message);
            return res.status(500).json({ success: false, message: 'Внутренняя ошибка сервера' });
        }

        const checkSql = 'SELECT id FROM user WHERE login = ?';
        db.get(checkSql, [login], (err, row) => {
            if (err) {
                console.error('Ошибка при проверке пользователя:', err.message);
                return res.status(500).json({ success: false, message: 'Внутренняя ошибка сервера' });
            }

            if (row) {
                return res.status(409).json({ success: false, message: 'Пользователь с таким логином уже существует' });
            }

            const insertSql = 'INSERT INTO user (login, pass, name, content) VALUES (?, ?, ?, ?)';
            db.run(insertSql, [login, hashedPassword, name || null, content || null], function(err) {
                if (err) {
                    console.error('Ошибка при регистрации пользователя:', err.message);
                    return res.status(500).json({ success: false, message: 'Внутренняя ошибка сервера' });
                }
                const newUser = {
                    id: this.lastID,
                    login: login,
                    name: name || null,
                    content: content || null
                };

                res.json({ success: true, message: 'Пользователь успешно зарегистрирован', user: newUser });
            });
        });
    });
});

app.post('/login', (req, res) => {
    const { login, password } = req.body;

    if (!login || !password) {
        return res.status(400).json({ success: false, message: 'Логин и пароль обязательны' });
    }

    const sql = 'SELECT id, login, pass, name, content FROM user WHERE login = ?';
    db.get(sql, [login], (err, user) => {
        if (err) {
            console.error('Ошибка при входе пользователя:', err.message);
            return res.status(500).json({ success: false, message: 'Внутренняя ошибка сервера' });
        }

        if (!user) {
            return res.status(401).json({ success: false, message: 'Неправильный логин или пароль' });
        }

        bcrypt.compare(password, user.pass, (err, result) => {
            if (err) {
                console.error('Ошибка при проверке пароля:', err.message);
                return res.status(500).json({ success: false, message: 'Внутренняя ошибка сервера' });
            }

            if (!result) {
                return res.status(401).json({ success: false, message: 'Неправильный логин или пароль' });
            }

            const userInfo = {
                id: user.id,
                login: user.login,
                name: user.name,
                content: user.content
            };

            res.json({ success: true, message: 'Успешный вход', user: userInfo });
        });
    });
});

app.get('/users', (req, res) => {
    const sql = 'SELECT id, login, name FROM user';
    db.all(sql, [], (err, rows) => {
        if (err) {
            console.error('Ошибка при получении пользователей:', err.message);
            return res.status(500).json({ success: false, message: 'Внутренняя ошибка сервера' });
        }

        res.json({ success: true, users: rows });
    });
});

// Запуск сервера
app.listen(PORT, () => {
    console.log(`Дух машины запущен:  http://localhost:${PORT}`);
    console.log('Доступные эндпоинты:');
    console.log('- GET /api/packages/search?query={query} - поиск пакетов через winget API');
    console.log('- GET /api/packages/:id - получить пакет по ID через winget API');
    console.log('- GET /api/cart/:userId - получить корзину пользователя');
    console.log('- POST /api/cart/add - добавить пакет в корзину');
    console.log('- DELETE /api/cart/remove - удалить пакет из корзины');
    console.log('- POST /register - регистрация пользователя');
    console.log('- POST /login - вход пользователя');
    console.log('- GET /users - получить всех пользователей (для дебаггинга)');
});



