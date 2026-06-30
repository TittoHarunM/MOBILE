// --- Global App State ---
let token = localStorage.getItem('token') || null;
let user = null;
try {
  user = JSON.parse(localStorage.getItem('user')) || null;
} catch (e) {
  user = null;
}

let eventsCache = [];
let selectedEvent = null;
let selectedCategoryId = null;
let ticketQty = 4; // Mockup shows 4 as default in counter

// API Endpoints Base
const API_URL = '';

// --- Toast Helper ---
function showToast(message, duration = 3000) {
  const toast = document.getElementById('toast');
  toast.innerText = message;
  toast.classList.remove('hidden');
  setTimeout(() => {
    toast.classList.add('hidden');
  }, duration);
}

// --- Navigation Controller (Routing) ---
function navigateTo(screenId) {
  // Hide all screens
  document.querySelectorAll('.screen').forEach(s => s.classList.remove('active'));
  
  // Show target screen
  const targetScreen = document.getElementById(screenId);
  if (targetScreen) {
    targetScreen.classList.add('active');
  }

  // Toggle Bottom Navigation Bar Visibility
  const bottomNav = document.getElementById('app-bottom-nav');
  const screensWithNav = ['screen-home', 'screen-search', 'screen-history', 'screen-profile'];
  
  if (screensWithNav.includes(screenId)) {
    bottomNav.classList.remove('hidden');
    // Highlight correct nav item
    document.querySelectorAll('.nav-item').forEach(item => {
      if (item.getAttribute('data-target') === screenId) {
        item.classList.add('active');
      } else {
        item.classList.remove('active');
      }
    });
  } else {
    bottomNav.classList.add('hidden');
  }

  // Run screen-specific initializers
  if (screenId === 'screen-home') {
    renderHomeEvents();
  } else if (screenId === 'screen-history') {
    if (!token) {
      showToast('Please log in to view your tickets history');
      navigateTo('screen-login');
    } else {
      loadHistory();
    }
  } else if (screenId === 'screen-profile') {
    if (!token) {
      showToast('Please log in to view your profile');
      navigateTo('screen-login');
    } else {
      loadProfile();
    }
  }
}

// Get Headers for API Request
function getHeaders() {
  const headers = {
    'Content-Type': 'application/json'
  };
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }
  return headers;
}

// --- API Service Calls ---

// Load events from REST API
async function fetchEvents() {
  try {
    const res = await fetch(`${API_URL}/api/events`);
    if (!res.ok) throw new Error('Failed to fetch events');
    eventsCache = await res.json();
    return eventsCache;
  } catch (error) {
    console.error(error);
    showToast('Failed to load events. Running offline mode with mock data.');
    return [];
  }
}

// Render Event List on Home Page
async function renderHomeEvents() {
  const listContainer = document.getElementById('home-events-list');
  listContainer.innerHTML = '<div class="loading">Loading events...</div>';

  if (eventsCache.length === 0) {
    await fetchEvents();
  }

  listContainer.innerHTML = '';
  
  if (eventsCache.length === 0) {
    listContainer.innerHTML = '<p class="empty-text">No events available.</p>';
    return;
  }

  eventsCache.forEach(event => {
    const card = document.createElement('div');
    card.className = 'event-card';
    card.innerHTML = `
      <div class="event-card-img">
        <img src="${event.image}" alt="${event.title}">
      </div>
      <div class="event-card-body">
        <div class="event-title-row">
          <h4 class="event-title">${event.title}</h4>
          <span class="badge badge-upcoming">${event.status}</span>
        </div>
        <div class="event-info-row">
          <span><i data-lucide="calendar"></i> ${event.date}</span>
          <span><i data-lucide="map-pin"></i> ${event.location}</span>
        </div>
        <button class="btn-buy-card" data-event-id="${event.id}">Buy Ticket</button>
      </div>
    `;
    
    // Attach click events
    card.addEventListener('click', (e) => {
      // If clicking Buy Ticket button specifically or the card itself
      showEventDetails(event.id);
    });

    listContainer.appendChild(card);
  });
  
  lucide.createIcons();
}

// Show Event Details Page
async function showEventDetails(eventId) {
  try {
    const res = await fetch(`${API_URL}/api/events/${eventId}`);
    if (!res.ok) throw new Error('Event not found');
    const event = await res.json();
    selectedEvent = event;

    // Populate Details Screen UI
    document.getElementById('detail-img').src = event.image;
    document.getElementById('detail-title').innerText = event.title;
    document.getElementById('detail-date').innerText = event.date;
    document.getElementById('detail-location').innerText = event.location;

    // Categories rendering
    const categoriesContainer = document.getElementById('detail-categories');
    categoriesContainer.innerHTML = '';
    
    event.categories.forEach((cat, index) => {
      const catCard = document.createElement('div');
      catCard.className = `category-card ${index === 0 ? 'selected' : ''}`;
      catCard.setAttribute('data-cat-id', cat.id);
      
      const formattedPrice = new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', minimumFractionDigits: 0 }).format(cat.price);
      
      catCard.innerHTML = `
        <div class="cat-details">
          <span class="cat-name">${cat.name}</span>
          <span class="cat-price">${formattedPrice}</span>
        </div>
        <div class="cat-radio"></div>
      `;

      catCard.addEventListener('click', () => {
        document.querySelectorAll('.category-card').forEach(c => c.classList.remove('selected'));
        catCard.classList.add('selected');
        selectedCategoryId = cat.id;
      });

      categoriesContainer.appendChild(catCard);
    });

    // Reset default selections
    selectedCategoryId = event.categories[0].id;
    ticketQty = 4; // Mockup shows 4 as default
    document.getElementById('qty-val').innerText = ticketQty;

    navigateTo('screen-detail');
  } catch (error) {
    showToast(error.message);
  }
}

// Purchase ticket API call
async function buyTicket() {
  if (!token) {
    showToast('Please login to buy tickets.');
    navigateTo('screen-login');
    return;
  }

  if (!selectedEvent || !selectedCategoryId) {
    showToast('Missing booking information.');
    return;
  }

  const btnBuy = document.getElementById('btn-buy-ticket');
  btnBuy.disabled = true;
  btnBuy.innerText = 'Processing...';

  try {
    const res = await fetch(`${API_URL}/api/tickets/buy`, {
      method: 'POST',
      headers: getHeaders(),
      body: JSON.stringify({
        eventId: selectedEvent.id,
        categoryId: selectedCategoryId,
        quantity: ticketQty
      })
    });

    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error || 'Failed to complete purchase');
    }

    showToast('Booking success! Payment verified.');
    // Redirect to history screen
    navigateTo('screen-history');
  } catch (error) {
    showToast(error.message);
  } finally {
    btnBuy.disabled = false;
    btnBuy.innerText = 'Buy Ticket';
  }
}

// Load purchase history
async function loadHistory() {
  const historyContainer = document.getElementById('history-items-list');
  const emptyState = document.getElementById('history-empty-state');
  
  historyContainer.innerHTML = '<div class="loading">Loading transaction history...</div>';
  emptyState.classList.add('hidden');

  try {
    const res = await fetch(`${API_URL}/api/tickets/history`, {
      headers: getHeaders()
    });

    if (!res.ok) {
      if (res.status === 401 || res.status === 403) {
        // Token expired
        logoutUser();
        return;
      }
      throw new Error('Failed to fetch history');
    }

    const tickets = await res.json();
    historyContainer.innerHTML = '';

    if (tickets.length === 0) {
      emptyState.classList.remove('hidden');
      return;
    }

    // Sort by purchased date or reverse array so latest is on top
    tickets.reverse().forEach(ticket => {
      const formattedPrice = new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', minimumFractionDigits: 0 }).format(ticket.price);
      
      const card = document.createElement('div');
      card.className = 'history-card';
      card.innerHTML = `
        <div class="history-icon-box">
          <i data-lucide="ticket"></i>
        </div>
        <div class="history-details">
          <h4 class="history-title">${selectedEvent && selectedEvent.id === ticket.eventId ? selectedEvent.title : 'Oasis - Concert'}</h4>
          <span class="history-meta">${ticket.quantity}x ${ticket.categoryName} - ${formattedPrice} - ${ticket.purchaseDate}</span>
        </div>
      `;
      historyContainer.appendChild(card);
    });

    lucide.createIcons();
  } catch (error) {
    historyContainer.innerHTML = '';
    showToast(error.message);
  }
}

// Load Profile Screen Details
async function loadProfile() {
  if (!token) return;

  try {
    const res = await fetch(`${API_URL}/api/profile`, {
      headers: getHeaders()
    });

    if (!res.ok) throw new Error('Failed to load profile');
    const userData = await res.json();
    user = userData;

    // Update profile layout fields
    document.getElementById('profile-name').innerText = user.name;
    document.getElementById('profile-email').innerText = user.email;
    if (user.avatar) {
      document.querySelectorAll('.user-avatar-img').forEach(img => {
        img.src = user.avatar;
      });
    }
  } catch (error) {
    console.error(error);
  }
}

// Log out user
function logoutUser() {
  token = null;
  user = null;
  localStorage.removeItem('token');
  localStorage.removeItem('user');
  
  // Reset all avatar indicators back to default placeholder
  document.querySelectorAll('.user-avatar-img').forEach(img => {
    img.src = '/images/default_avatar.jpg';
  });

  showToast('Logged out successfully');
  navigateTo('screen-login');
}

// Search Logic
function handleSearch(query) {
  const resultsContainer = document.getElementById('search-results-list');
  const emptyState = document.getElementById('search-empty-state');
  
  resultsContainer.innerHTML = '';
  
  if (!query.trim()) {
    emptyState.classList.remove('hidden');
    emptyState.querySelector('p').innerText = 'Type to search for amazing concerts';
    return;
  }

  const matches = eventsCache.filter(event => 
    event.title.toLowerCase().includes(query.toLowerCase()) ||
    event.location.toLowerCase().includes(query.toLowerCase())
  );

  if (matches.length === 0) {
    emptyState.classList.remove('hidden');
    emptyState.querySelector('p').innerText = `No results found for "${query}"`;
    return;
  }

  emptyState.classList.add('hidden');
  matches.forEach(event => {
    const card = document.createElement('div');
    card.className = 'event-card';
    card.innerHTML = `
      <div class="event-card-img">
        <img src="${event.image}" alt="${event.title}">
      </div>
      <div class="event-card-body">
        <div class="event-title-row">
          <h4 class="event-title">${event.title}</h4>
          <span class="badge badge-upcoming">${event.status}</span>
        </div>
        <div class="event-info-row">
          <span><i data-lucide="calendar"></i> ${event.date}</span>
          <span><i data-lucide="map-pin"></i> ${event.location}</span>
        </div>
        <button class="btn-buy-card" data-event-id="${event.id}">Buy Ticket</button>
      </div>
    `;

    card.addEventListener('click', () => {
      showEventDetails(event.id);
    });

    resultsContainer.appendChild(card);
  });

  lucide.createIcons();
}

// --- Event Listeners Initialization ---
document.addEventListener('DOMContentLoaded', () => {
  // Load Icons
  lucide.createIcons();

  // Load Initial Event Cache & Render Home
  renderHomeEvents();

  // If user is already stored in local storage, bind avatar images immediately
  if (user && user.avatar) {
    document.querySelectorAll('.user-avatar-img').forEach(img => {
      img.src = user.avatar;
    });
  }

  // --- View Setup & Toggles ---
  
  // Bottom Navigation click handlers
  document.querySelectorAll('.nav-item').forEach(item => {
    item.addEventListener('click', (e) => {
      const target = item.getAttribute('data-target');
      navigateTo(target);
    });
  });

  // Auth screen link triggers
  document.getElementById('link-to-register').addEventListener('click', (e) => {
    e.preventDefault();
    navigateTo('screen-register');
  });
  document.getElementById('link-to-login').addEventListener('click', (e) => {
    e.preventDefault();
    navigateTo('screen-login');
  });

  // Header profile button click redirects to profile tab
  document.querySelectorAll('.header-avatar-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      navigateTo('screen-profile');
    });
  });

  // Detail Page Back button click returns to Home
  document.getElementById('detail-back-btn').addEventListener('click', () => {
    navigateTo('screen-home');
  });

  // --- Auth Form Submit Triggers ---

  // Login
  document.getElementById('login-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const username = document.getElementById('login-username').value;
    const password = document.getElementById('login-password').value;

    try {
      const res = await fetch(`${API_URL}/api/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password })
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Login failed');

      token = data.token;
      user = data.user;
      localStorage.setItem('token', token);
      localStorage.setItem('user', JSON.stringify(user));

      // Bind avatar
      document.querySelectorAll('.user-avatar-img').forEach(img => {
        img.src = user.avatar;
      });

      showToast('Logged in successfully');
      navigateTo('screen-home');

      // Clear input fields
      document.getElementById('login-form').reset();
    } catch (error) {
      showToast(error.message);
    }
  });

  // Register
  document.getElementById('register-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const username = document.getElementById('reg-username').value;
    const email = document.getElementById('reg-email').value;
    const password = document.getElementById('reg-password').value;

    try {
      const res = await fetch(`${API_URL}/api/auth/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, email, password, name: username })
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Registration failed');

      showToast('Sign up successful! Please log in.');
      navigateTo('screen-login');
      document.getElementById('register-form').reset();
    } catch (error) {
      showToast(error.message);
    }
  });

  // Logout Trigger
  document.getElementById('btn-logout').addEventListener('click', logoutUser);

  // Profile Sub-menu redirect shortcuts
  document.getElementById('menu-my-tickets').addEventListener('click', () => {
    navigateTo('screen-history');
  });

  // --- Booking Ticket Counter Actions ---
  const qtyVal = document.getElementById('qty-val');
  
  document.getElementById('qty-minus').addEventListener('click', () => {
    if (ticketQty > 1) {
      ticketQty--;
      qtyVal.innerText = ticketQty;
    }
  });

  document.getElementById('qty-plus').addEventListener('click', () => {
    if (ticketQty < 4) {
      ticketQty++;
      qtyVal.innerText = ticketQty;
    } else {
      showToast('Maximum 4 tickets per user allowed');
    }
  });

  // Buy Ticket Button in Detail View
  document.getElementById('btn-buy-ticket').addEventListener('click', buyTicket);

  // --- Real-time Search Handler ---
  const searchInput = document.getElementById('search-input');
  
  searchInput.addEventListener('input', (e) => {
    handleSearch(e.target.value);
  });

  document.getElementById('search-btn').addEventListener('click', () => {
    handleSearch(searchInput.value);
  });

  // Bell icon visual alert click
  document.querySelectorAll('#home-bell-btn, #history-bell-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      showToast('No new notifications.');
    });
  });

  // Default Entry View: Guest Home page access
  navigateTo('screen-home');
});
