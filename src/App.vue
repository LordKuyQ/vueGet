<script setup>
import { ref, computed, onMounted } from 'vue';
import SearchPackages from './components/SearchPackages.vue';
import Cart from './components/Cart.vue';
import WingetCommandGenerator from './components/WingetCommandGenerator.vue';

const cartItems = ref([]);
const currentUser = ref(null);

const packageIds = computed(() => {
  return cartItems.value.map(pkg => pkg.id);
});

const addToCart = (pkg) => {
  if (!cartItems.value.some(item => item.id === pkg.id)) {
    cartItems.value.push({...pkg});
    localStorage.setItem('winget-cart', JSON.stringify(cartItems.value));
  }
};

const removeFromCart = (pkg) => {
  cartItems.value = cartItems.value.filter(item => item.id !== pkg.id);
  localStorage.setItem('winget-cart', JSON.stringify(cartItems.value));
};

onMounted(() => {
  if (typeof window !== 'undefined' && window.localStorage) {
    const savedCart = localStorage.getItem('winget-cart');
    if (savedCart) {
      cartItems.value = JSON.parse(savedCart);
    }

    const savedUser = localStorage.getItem('currentUser');
    if (savedUser) {
      currentUser.value = JSON.parse(savedUser);
    }
  }
});
</script>

<template>
  <div id="app">
    <header>
      <div class="navbar">
        <h1>VueWinGet - Поиск и установка приложений</h1>
        <p class="subtitle">Найти, добавить в корзину и сгенерировать команду установки winget</p>
      </div>
    </header>

    <main>
      <section class="search-section">
        <SearchPackages
          @add-to-cart="addToCart"
          @remove-from-cart="removeFromCart"
        />
      </section>

      <section class="cart-section">
        <Cart
          ref="cartRef"
          @package-added="addToCart"
          @package-removed="removeFromCart"
        />
      </section>

      <section class="command-section">
        <WingetCommandGenerator
          :package-ids="packageIds"
        />
      </section>
    </main>


  </div>
</template>

<style>
#app {
  min-height: 100vh;
  display: flex;
  flex-direction: column;
}

header {
  background-color: #34363a;
  color: white;
  padding: 1rem 2rem;
}

.navbar {
  max-width: 1200px;
  margin: 0 auto;
}

.navbar h1 {
  margin: 0;
  font-size: 1.8rem;
}

.subtitle {
  margin: 0.5rem 0 0;
  color: #ccc;
  font-style: italic;
}

main {
  flex: 1;
  padding: 2rem 1rem;
  max-width: 1200px;
  margin: 0 auto;
  width: 100%;
}

section {
  margin-bottom: 2rem;
  padding: 1.5rem;
  border-radius: 8px;
  background-color: #f8f9fa;
}

.search-section {
  background-color: white;
  border: 1px solid #dee2e6;
}

.cart-section {
  background-color: white;
  border: 1px solid #dee2e6;
}

.command-section {
  background-color: white;
  border: 1px solid #dee2e6;
}

footer {
  background-color: #34363a;
  color: white;
  text-align: center;
  padding: 1rem;
  margin-top: auto;
}

@media (max-width: 768px) {
  header {
    padding: 1rem;
  }

  main {
    padding: 1rem 0.5rem;
  }

  .navbar h1 {
    font-size: 1.5rem;
  }

  section {
    padding: 1rem;
  }
}
</style>

<style scoped>
header {
  line-height: 1.5;
}

.logo {
  display: block;
  margin: 0 auto 2rem;
}

@media (min-width: 1024px) {
  header {
    display: flex;
    place-items: center;
    padding-right: calc(var(--section-gap) / 2);
  }

  .logo {
    margin: 0 2rem 0 0;
  }

  header .wrapper {
    display: flex;
    place-items: flex-start;
    flex-wrap: wrap;
  }
}
</style>
