<template>
  <div class="auth-container">
    <div v-if="!isLoggedIn" class="auth-form">
      <h2>{{ isLoginMode ? 'Вход' : 'Регистрация' }}</h2>
      
      <form @submit.prevent="handleSubmit">
        <div class="form-group">
          <label for="login">Логин:</label>
          <input 
            type="text" 
            id="login" 
            v-model="credentials.login" 
            required
            placeholder="Введите логин"
          >
        </div>
        
        <div class="form-group">
          <label for="password">Пароль:</label>
          <input 
            type="password" 
            id="password" 
            v-model="credentials.password" 
            required
            placeholder="Введите пароль"
          >
        </div>
        
        <div v-if="!isLoginMode" class="form-group">
          <label for="name">Имя:</label>
          <input 
            type="text" 
            id="name" 
            v-model="credentials.name" 
            :required="!isLoginMode"
            placeholder="Введите имя"
          >
        </div>
        
        <div v-if="!isLoginMode" class="form-group">
          <label for="content">Описание:</label>
          <textarea 
            id="content" 
            v-model="credentials.content" 
            placeholder="Введите описание (необязательно)"
          ></textarea>
        </div>
        
        <div class="button-group">
          <button type="submit" :disabled="loading">
            {{ loading ? 'Обработка...' : (isLoginMode ? 'Войти' : 'Зарегистрироваться') }}
          </button>
          
          <button type="button" @click="toggleMode" :disabled="loading">
            {{ isLoginMode ? 'Создать аккаунт' : 'Войти' }}
          </button>
        </div>
        
        <div v-if="message" :class="['message', messageType]">
          {{ message }}
        </div>
      </form>
    </div>
    
    <div v-else class="dashboard">
      <h2>Добро пожаловать, {{ currentUser.name || currentUser.login }}!</h2>
      
      <div class="user-info">
        <p>ID: {{ currentUser.id }}</p>
        <p>Логин: {{ currentUser.login }}</p>
        <p>Имя: {{ currentUser.name || 'Не указано' }}</p>
      </div>
      
      <button @click="logout" class="logout-button">Выйти</button>
      
      <div class="users-table-container">
        <h3>Все пользователи (для дебаггинга)</h3>
        <table class="users-table">
          <thead>
            <tr>
              <th>ID</th>
              <th>Логин</th>
              <th>Имя</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="user in users" :key="user.id">
              <td>{{ user.id }}</td>
              <td>{{ user.login }}</td>
              <td>{{ user.name || 'Не указано' }}</td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, onMounted } from 'vue';

// Состояния
const isLoggedIn = ref(false);
const currentUser = ref(null);
const users = ref([]);
const loading = ref(false);
const message = ref('');
const messageType = ref(''); // 'success' или 'error'

const isLoginMode = ref(true);

const credentials = ref({
  login: '',
  password: '',
  name: '',
  content: ''
});

const toggleMode = () => {
  isLoginMode.value = !isLoginMode.value;
  clearMessage();
};

const handleSubmit = async () => {
  if (loading.value) return;

  loading.value = true;
  clearMessage();

  try {
    let url, data;

    if (isLoginMode.value) {
      url = 'http://localhost:3000/login';
      data = {
        login: credentials.value.login,
        password: credentials.value.password
      };
    } else {
      url = 'http://localhost:3000/register';
      data = {
        login: credentials.value.login,
        password: credentials.value.password,
        name: credentials.value.name,
        content: credentials.value.content
      };
    }

    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(data)
    });

    const result = await response.json();

    if (result.success) {
      if (isLoginMode.value) {
        currentUser.value = result.user;
        isLoggedIn.value = true;
        localStorage.setItem('currentUser', JSON.stringify(result.user));
        showMessage('Успешный вход!', 'success');

        await loadUsers();
      } else {
        showMessage('Регистрация прошла успешно!', 'success');
        setTimeout(() => {
          isLoginMode.value = true;
          credentials.value = { login: '', password: '', name: '', content: '' };
        }, 1500);
      }
    } else {
      showMessage(result.message || 'Произошла ошибка', 'error');
    }
  } catch (error) {
    console.error('Ошибка при запросе:', error);
    showMessage('Ошибка соединения с сервером', 'error');
  } finally {
    loading.value = false;
  }
};

const loadUsers = async () => {
  try {
    const response = await fetch('http://localhost:3000/users');
    const result = await response.json();
    
    if (result.success) {
      users.value = result.users;
    } else {
      console.error('Ошибка при загрузке пользователей:', result.message);
    }
  } catch (error) {
    console.error('Ошибка при загрузке пользователей:', error);
  }
};

const logout = () => {
  isLoggedIn.value = false;
  currentUser.value = null;
  users.value = [];
  credentials.value = { login: '', password: '', name: '', content: '' };
  localStorage.removeItem('currentUser');
  showMessage('Вы вышли из системы', 'success');
};

const showMessage = (text, type) => {
  message.value = text;
  messageType.value = type;
  
  setTimeout(clearMessage, 5000);
};

const clearMessage = () => {
  message.value = '';
  messageType.value = '';
};
onMounted(() => {
  const savedUser = localStorage.getItem('currentUser');
  if (savedUser) {
    const user = JSON.parse(savedUser);
    currentUser.value = user;
    isLoggedIn.value = true;
    loadUsers();
  }
});

</script>

<style scoped>
.auth-container {
  max-width: 600px;
  margin: 2rem auto;
  padding: 2rem;
  font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;
}

.auth-form {
  background: white;
  padding: 2rem;
  border-radius: 8px;
  box-shadow: 0 4px 6px rgba(0, 0, 0, 0.1);
}

h2 {
  text-align: center;
  margin-bottom: 1.5rem;
  color: #2c3e50;
}

.form-group {
  margin-bottom: 1rem;
}

label {
  display: block;
  margin-bottom: 0.5rem;
  font-weight: bold;
  color: #34495e;
}

input, textarea {
  width: 100%;
  padding: 0.75rem;
  border: 1px solid #ddd;
  border-radius: 4px;
  font-size: 1rem;
  box-sizing: border-box;
}

input:focus, textarea:focus {
  outline: none;
  border-color: #3498db;
  box-shadow: 0 0 0 2px rgba(52, 152, 219, 0.2);
}

.button-group {
  display: flex;
  gap: 1rem;
  margin-top: 1.5rem;
}

button {
  flex: 1;
  padding: 0.75rem 1.5rem;
  border: none;
  border-radius: 4px;
  font-size: 1rem;
  cursor: pointer;
  transition: background-color 0.3s;
}

button[type="submit"] {
  background-color: #3498db;
  color: white;
}

button[type="submit"]:hover:not(:disabled) {
  background-color: #2980b9;
}

button[type="button"] {
  background-color: #ecf0f1;
  color: #2c3e50;
}

button[type="button"]:hover:not(:disabled) {
  background-color: #d5dbdb;
}

button:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

.message {
  margin-top: 1rem;
  padding: 0.75rem;
  border-radius: 4px;
  text-align: center;
}

.message.success {
  background-color: #d4edda;
  color: #155724;
  border: 1px solid #c3e6cb;
}

.message.error {
  background-color: #f8d7da;
  color: #721c24;
  border: 1px solid #f5c6cb;
}

.dashboard {
  background: white;
  padding: 2rem;
  border-radius: 8px;
  box-shadow: 0 4px 6px rgba(0, 0, 0, 0.1);
}

.user-info {
  background: #f8f9fa;
  padding: 1rem;
  border-radius: 4px;
  margin: 1.5rem 0;
}

.user-info p {
  margin: 0.5rem 0;
}

.logout-button {
  background-color: #e74c3c;
  color: white;
  padding: 0.75rem 1.5rem;
  border: none;
  border-radius: 4px;
  cursor: pointer;
  font-size: 1rem;
}

.logout-button:hover {
  background-color: #c0392b;
}

.users-table-container {
  margin-top: 2rem;
}

.users-table-container h3 {
  margin-bottom: 1rem;
  color: #2c3e50;
}

.users-table {
  width: 100%;
  border-collapse: collapse;
  margin-top: 1rem;
}

.users-table th,
.users-table td {
  padding: 0.75rem;
  text-align: left;
  border-bottom: 1px solid #ddd;
}

.users-table th {
  background-color: #f8f9fa;
  font-weight: bold;
}

.users-table tr:hover {
  background-color: #f5f5f5;
}
</style>