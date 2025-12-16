<template>
  <div class="cart">
    <h2>Корзина установки</h2>

    <div v-if="cart.length === 0" class="empty-cart">
      Корзина пуста. Добавьте пакеты через поиск.
    </div>

    <div v-else class="cart-items">
      <div
        v-for="pkg in cart"
        :key="pkg.id"
        class="cart-item"
      >
        <div class="item-info">
          <h3>{{ pkg.name }}</h3>
          <p class="item-id">{{ pkg.id }}</p>
          <p class="item-version">Версия: {{ pkg.version }}</p>
        </div>
        <div class="item-actions">
          <button
            @click="removeFromCart(pkg.id)"
            class="btn-remove"
          >
            Удалить
          </button>
        </div>
      </div>

      <div class="cart-actions">
        <button
          @click="clearCart"
          class="btn-clear"
        >
          Очистить корзину
        </button>
        <button
          @click="generateWingetCommand"
          class="btn-generate"
          :disabled="cart.length === 0"
        >
          Сгенерировать команду
        </button>
      </div>
    </div>

    <div v-if="showCommandModal" class="modal-overlay" @click="closeModal">
      <div class="modal-content" @click.stop>
        <h3>Сгенерированная команда winget</h3>
        <div class="command-output">
          <pre>{{ wingetCommand }}</pre>
          <button
            @click="copyToClipboard"
            class="btn-copy"
          >
            {{ copySuccess ? 'Скопировано!' : 'Копировать в буфер' }}
          </button>
        </div>
        <button
          @click="closeModal"
          class="btn-close"
        >
          Закрыть
        </button>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, onMounted } from 'vue';

const props = defineProps({});

const cart = ref([]);
const showCommandModal = ref(false);
const wingetCommand = ref('');
const copySuccess = ref(false);

// Define emits
const emit = defineEmits(['package-added', 'package-removed', 'cart-updated']);

// Функция для получения текущего ID пользователя из localStorage
const getCurrentUserId = () => {
  const userStr = localStorage.getItem('currentUser');
  if (userStr) {
    const user = JSON.parse(userStr);
    return user.id;
  }
  return null;
};

onMounted(() => {
  loadCart();
});

// Загрузка корзины с учетом аутентификации
const loadCart = async () => {
  const userId = getCurrentUserId();

  if (userId) {
    // Если пользователь авторизован, грузим корзину с сервера
    try {
      const response = await fetch(`http://localhost:3000/api/cart/${userId}`);
      if (response.ok) {
        const data = await response.json();
        if (data.success) {
          cart.value = data.cart;
          localStorage.setItem('winget-cart', JSON.stringify(cart.value));
          emit('cart-updated', cart.value);
          return;
        }
      }
    } catch (error) {
      console.error('Ошибка при загрузке корзины с сервера:', error);
    }
  }

  // Если пользователь не авторизован или ошибка загрузки, используем localStorage
  const storedCart = localStorage.getItem('winget-cart');
  if (storedCart) {
    cart.value = JSON.parse(storedCart);
    emit('cart-updated', cart.value);
  }
};

const saveCart = async () => {
  localStorage.setItem('winget-cart', JSON.stringify(cart.value));
  emit('cart-updated', cart.value);

  const userId = getCurrentUserId();
  if (userId) {
    // Если пользователь авторизован, синхронизируем с сервером
    // Для производительности, обновляем только на сервере, не грузим каждый раз с сервера
    try {
      // Просто сохраняем текущее состояние корзины на сервере
      const storedCart = JSON.parse(localStorage.getItem('winget-cart') || '[]');

      // Проверим текущую корзину на сервере
      const currentCartResponse = await fetch(`http://localhost:3000/api/cart/${userId}`);
      let currentServerCart = [];
      if (currentCartResponse.ok) {
        const data = await currentCartResponse.json();
        if (data.success) {
          currentServerCart = data.cart;
        }
      }

      // Найти элементы, которые нужно добавить
      const itemsToAdd = storedCart.filter(localItem =>
        !currentServerCart.some(serverItem => serverItem.id === localItem.id)
      );

      // Найти элементы, которые нужно удалить
      const itemsToRemove = currentServerCart.filter(serverItem =>
        !storedCart.some(localItem => serverItem.id === localItem.id)
      );

      // Добавить новые элементы
      for (const pkg of itemsToAdd) {
        await fetch('http://localhost:3000/api/cart/add', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({
            userId: userId,
            packageId: pkg.id
          })
        });
      }

      // Удалить лишние элементы
      for (const pkg of itemsToRemove) {
        await fetch('http://localhost:3000/api/cart/remove', {
          method: 'DELETE',
          headers: {
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({
            userId: userId,
            packageId: pkg.id
          })
        });
      }
    } catch (error) {
      console.error('Ошибка при синхронизации корзины с сервером:', error);
    }
  }
};

const addToCart = async (pkg) => {
  if (!cart.value.some(item => item.id === pkg.id)) {
    cart.value.push(pkg);

    const userId = getCurrentUserId();
    if (userId) {
      // Добавить в корзину на сервере
      try {
        const response = await fetch('http://localhost:3000/api/cart/add', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({
            userId: userId,
            packageId: pkg.id
          })
        });
      } catch (error) {
        console.error('Ошибка при добавлении в корзину на сервере:', error);
      }
    }

    saveCart(); // Сохраняем в localStorage и синхронизируем
    emit('package-added', pkg);
  }
};

const removeFromCart = async (id) => {
  const removedItem = cart.value.find(item => item.id === id);
  cart.value = cart.value.filter(item => item.id !== id);

  const userId = getCurrentUserId();
  if (userId) {
    // Удалить из корзины на сервере
    try {
      const response = await fetch('http://localhost:3000/api/cart/remove', {
        method: 'DELETE',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          userId: userId,
          packageId: id
        })
      });
    } catch (error) {
      console.error('Ошибка при удалении из корзины на сервере:', error);
    }
  }

  saveCart(); // Сохраняем в localStorage и синхронизируем
  if (removedItem) {
    emit('package-removed', removedItem);
  }
};

const clearCart = () => {
  cart.value = [];
  saveCart();
};

const generateWingetCommand = () => {
  if (cart.value.length === 0) return;

  const packageIds = cart.value.map(pkg => `--id ${pkg.id}`).join(' ');
  wingetCommand.value = `winget install ${packageIds} --silent`;

  showCommandModal.value = true;
  copySuccess.value = false;
};

const copyToClipboard = () => {
  navigator.clipboard.writeText(wingetCommand.value)
    .then(() => {
      copySuccess.value = true;
      setTimeout(() => {
        copySuccess.value = false;
      }, 2000);
    })
    .catch(err => {
      console.error('Ошибка при копировании в буфер обмена:', err);
    });
};

const closeModal = () => {
  showCommandModal.value = false;
};

defineExpose({
  addToCart,
  removeFromCart
});
</script>

<style scoped>
.cart {
  max-width: 800px;
  margin: 0 auto;
  padding: 20px;
}

.empty-cart {
  text-align: center;
  padding: 40px;
  color: #666;
  font-size: 18px;
}

.cart-items {
  margin-bottom: 20px;
}

.cart-item {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 15px;
  border: 1px solid #ddd;
  border-radius: 8px;
  margin-bottom: 10px;
  background-color: #f9f9f9;
}

.item-info h3 {
  margin: 0 0 5px 0;
  color: #333;
}

.item-id {
  font-family: monospace;
  color: #666;
  margin: 0;
}

.item-version {
  color: #777;
  margin: 5px 0 0 0;
}

.item-actions {
  display: flex;
  gap: 10px;
}

.btn-remove {
  padding: 5px 10px;
  background-color: #dc3545;
  color: white;
  border: none;
  border-radius: 4px;
  cursor: pointer;
}

.btn-remove:hover {
  background-color: #c82333;
}

.cart-actions {
  display: flex;
  justify-content: flex-end;
  gap: 10px;
  margin-top: 20px;
}

.btn-clear {
  padding: 8px 16px;
  background-color: #6c757d;
  color: white;
  border: none;
  border-radius: 4px;
  cursor: pointer;
}

.btn-clear:hover {
  background-color: #5a6268;
}

.btn-generate {
  padding: 8px 16px;
  background-color: #28a745;
  color: white;
  border: none;
  border-radius: 4px;
  cursor: pointer;
}

.btn-generate:hover:not(:disabled) {
  background-color: #218838;
}

.btn-generate:disabled {
  background-color: #6c757d;
  cursor: not-allowed;
}

.modal-overlay {
  position: fixed;
  top: 0;
  left: 0;
  width: 100%;
  height: 100%;
  background-color: rgba(0, 0, 0, 0.5);
  display: flex;
  justify-content: center;
  align-items: center;
  z-index: 1000;
}

.modal-content {
  background-color: white;
  padding: 20px;
  border-radius: 8px;
  width: 90%;
  max-width: 600px;
  max-height: 80vh;
  overflow-y: auto;
}

.command-output {
  margin: 15px 0;
  padding: 10px;
  background-color: #f4f4f4;
  border-radius: 4px;
  border: 1px solid #ddd;
}

.command-output pre {
  margin: 0;
  white-space: pre-wrap;
  word-break: break-all;
}

.btn-copy {
  margin-top: 10px;
  padding: 8px 16px;
  background-color: #007bff;
  color: white;
  border: none;
  border-radius: 4px;
  cursor: pointer;
}

.btn-copy:hover {
  background-color: #0056b3;
}

.btn-close {
  margin-top: 10px;
  padding: 8px 16px;
  background-color: #6c757d;
  color: white;
  border: none;
  border-radius: 4px;
  cursor: pointer;
}

.btn-close:hover {
  background-color: #5a6268;
}

@media (max-width: 768px) {
  .cart-item {
    flex-direction: column;
    align-items: flex-start;
    gap: 10px;
  }

  .item-actions {
    align-self: flex-end;
  }

  .cart-actions {
    flex-direction: column;
  }

  .btn-clear, .btn-generate {
    align-self: flex-end;
  }
}
</style>