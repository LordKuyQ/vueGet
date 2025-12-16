<template>
  <div class="search-packages">
    <h2>Поиск пакетов winget</h2>
    <div class="search-controls">
      <input
        v-model="searchQuery"
        type="text"
        placeholder="Поиск по названию, описанию или тегам..."
        @keyup.enter="performSearch"
      />
      <button @click="performSearch">Поиск</button>
    </div>

    <div v-if="loading" class="loading">
      Загрузка...
    </div>

    <div v-else-if="error" class="error">
      {{ error }}
    </div>

    <div v-else-if="packages.length === 0 && searchQuery" class="no-results">
      Ничего не найдено по запросу "{{ searchQuery }}"
    </div>

    <div v-else class="packages-list">
      <div
        v-for="pkg in packages"
        :key="pkg.id"
        class="package-card"
        :class="{ 'in-cart': isInCart(pkg.id) }"
      >
        <div class="package-info">
          <h3>{{ pkg.name }}</h3>
          <p class="package-id">{{ pkg.id }}</p>
          <p class="package-version">Версия: {{ pkg.version }}</p>
          <p class="package-publisher">Разработчик: {{ pkg.publisher }}</p>
          <p class="package-description">{{ pkg.description }}</p>
          <div class="package-tags">
            <span
              v-for="tag in pkg.tags"
              :key="tag"
              class="tag"
            >
              {{ tag }}
            </span>
          </div>
        </div>
        <div class="package-actions">
          <button
            @click="toggleCart(pkg)"
            :class="['btn', isInCart(pkg.id) ? 'btn-remove' : 'btn-add']"
          >
            {{ isInCart(pkg.id) ? 'Удалить из корзины' : 'Добавить в корзину' }}
          </button>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, onMounted } from 'vue';

const props = defineProps({
  initialQuery: {
    type: String,
    default: ''
  }
});

const packages = ref([]);
const searchQuery = ref(props.initialQuery);
const loading = ref(false);
const error = ref('');

const performSearch = async () => {
  loading.value = true;
  error.value = '';

  try {
    // Если запрос пустой, делаем запрос без параметра query, иначе с параметром
    let url = 'http://localhost:3000/api/packages/search';
    if (searchQuery.value) {
      url += `?query=${encodeURIComponent(searchQuery.value)}`;
    }

    const response = await fetch(url);

    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`);
    }

    const data = await response.json();
    // Убедимся, что данные - это массив
    packages.value = Array.isArray(data) ? data : [];
  } catch (err) {
    error.value = 'Ошибка при поиске пакетов. Пожалуйста, попробуйте еще раз.';
    console.error('Ошибка при поиске пакетов:', err);
  } finally {
    loading.value = false;
  }
};

const toggleCart = (pkg) => {
  if (isInCart(pkg.id)) {
    emit('remove-from-cart', pkg);
  } else {
    emit('add-to-cart', pkg);
  }
};

const isInCart = (id) => {
  const cart = JSON.parse(localStorage.getItem('winget-cart') || '[]');
  return cart.some((item) => item.id === id);
};

const emit = defineEmits(['add-to-cart', 'remove-from-cart']);

onMounted(() => {
  // Загружаем пакеты по умолчанию, даже если нет начального запроса
  performSearch();
});
</script>

<style scoped>
.search-packages {
  max-width: 1200px;
  margin: 0 auto;
  padding: 20px;
}

.search-controls {
  display: flex;
  gap: 10px;
  margin-bottom: 20px;
}

.search-controls input {
  flex: 1;
  padding: 10px;
  border: 1px solid #ccc;
  border-radius: 4px;
  font-size: 16px;
}

.search-controls button {
  padding: 10px 20px;
  background-color: #007bff;
  color: white;
  border: none;
  border-radius: 4px;
  cursor: pointer;
  font-size: 16px;
}

.search-controls button:hover {
  background-color: #0056b3;
}

.loading {
  text-align: center;
  padding: 20px;
  font-size: 18px;
}

.error {
  color: #dc3545;
  text-align: center;
  padding: 20px;
  font-size: 18px;
}

.no-results {
  text-align: center;
  padding: 20px;
  font-size: 18px;
}

.packages-list {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(400px, 1fr));
  gap: 20px;
}

.package-card {
  border: 1px solid #ddd;
  border-radius: 8px;
  padding: 15px;
  transition: box-shadow 0.3s ease;
  background-color: #fff;
}

.package-card:hover {
  box-shadow: 0 4px 8px rgba(0,0,0,0.1);
}

.package-card.in-cart {
  border-left: 4px solid #28a745;
}

.package-info h3 {
  margin: 0 0 10px 0;
  color: #333;
}

.package-id {
  font-family: monospace;
  color: #666;
  margin: 5px 0;
}

.package-version,
.package-publisher {
  color: #555;
  margin: 5px 0;
}

.package-description {
  color: #777;
  margin: 10px 0;
}

.package-tags {
  display: flex;
  flex-wrap: wrap;
  gap: 5px;
  margin-top: 10px;
}

.tag {
  background-color: #e9ecef;
  color: #495057;
  padding: 2px 6px;
  border-radius: 4px;
  font-size: 0.8em;
}

.package-actions {
  margin-top: 15px;
  display: flex;
  justify-content: flex-end;
}

.btn {
  padding: 8px 16px;
  border: none;
  border-radius: 4px;
  cursor: pointer;
  font-size: 14px;
}

.btn-add {
  background-color: #28a745;
  color: white;
}

.btn-add:hover {
  background-color: #218838;
}

.btn-remove {
  background-color: #dc3545;
  color: white;
}

.btn-remove:hover {
  background-color: #c82333;
}

@media (max-width: 768px) {
  .packages-list {
    grid-template-columns: 1fr;
  }

  .search-controls {
    flex-direction: column;
  }
}
</style>


