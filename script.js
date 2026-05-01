/**
 * Virtual Zoo – Main Script
 * Handles: data loading, rendering, search/filter, modal, quiz, dark mode, favorites, lazy loading
 */

'use strict';

// ─── State ───────────────────────────────────────────────────────────────────
let allAnimals = [];
let filteredAnimals = [];
let currentFilter = 'all';
let currentSearch = '';
let quizScore = 0;
let quizIndex = 0;
let quizAnswered = false;
let currentGalleryIndex = 0;
let currentModalAnimal = null;

// ─── DOM Ready ────────────────────────────────────────────────────────────────
document.addEventListener('DOMContentLoaded', () => {
  initLoader();
  initDarkMode();
  initNavbar();
  loadAnimals();
});

// ─── Loader ───────────────────────────────────────────────────────────────────
function initLoader() {
  const loader = document.getElementById('loader');
  if (!loader) return;
  window.addEventListener('load', () => {
    setTimeout(() => loader.classList.add('hidden'), 600);
  });
}

// ─── Dark Mode ────────────────────────────────────────────────────────────────
function initDarkMode() {
  const btn = document.getElementById('darkToggle');
  if (!btn) return;
  const saved = localStorage.getItem('zoo-dark');
  if (saved === 'true') applyDark(true);

  btn.addEventListener('click', () => {
    const isDark = document.body.classList.contains('dark');
    applyDark(!isDark);
    localStorage.setItem('zoo-dark', !isDark);
  });
}

function applyDark(on) {
  document.body.classList.toggle('dark', on);
  const icon = document.querySelector('#darkToggle i');
  if (icon) {
    icon.className = on ? 'fas fa-sun' : 'fas fa-moon';
  }
}

// ─── Navbar ───────────────────────────────────────────────────────────────────
function initNavbar() {
  const navbar = document.getElementById('navbar');
  const hamburger = document.getElementById('hamburger');
  const navLinks = document.getElementById('navLinks');

  // Scroll effect
  window.addEventListener('scroll', () => {
    if (navbar) navbar.classList.toggle('scrolled', window.scrollY > 50);
  });

  // Hamburger toggle
  if (hamburger && navLinks) {
    hamburger.addEventListener('click', () => {
      hamburger.classList.toggle('open');
      navLinks.classList.toggle('open');
    });
    // Close on link click
    navLinks.querySelectorAll('a').forEach(a => {
      a.addEventListener('click', () => {
        hamburger.classList.remove('open');
        navLinks.classList.remove('open');
      });
    });
  }
}

// ─── Load Animals Data ────────────────────────────────────────────────────────
async function loadAnimals() {
  try {
    const res = await fetch('animals.json');
    if (!res.ok) throw new Error('Failed to fetch animals.json');
    allAnimals = await res.json();
    filteredAnimals = [...allAnimals];
    onDataLoaded();
  } catch (err) {
    console.error('Error loading animals:', err);
  }
}

function onDataLoaded() {
  const page = detectPage();

  if (page === 'home') {
    renderFeatured();
    updateCategoryCounts();
    initQuiz();
    initContactForm();
    initScrollReveal();
  }

  if (page === 'animals') {
    initGalleryPage();
    initScrollReveal();
  }

  initModal();
}

function detectPage() {
  const path = window.location.pathname;
  if (path.includes('animals.html')) return 'animals';
  return 'home';
}

// ─── Render Featured Animals (Home) ──────────────────────────────────────────
function renderFeatured() {
  const grid = document.getElementById('featuredGrid');
  if (!grid) return;
  const featured = allAnimals.filter(a => a.featured);
  grid.innerHTML = featured.map((a, i) => buildCard(a, i)).join('');
  attachCardEvents(grid);
  lazyLoadImages(grid);
}

// ─── Category Counts ──────────────────────────────────────────────────────────
function updateCategoryCounts() {
  ['mammals', 'birds', 'reptiles', 'aquatic'].forEach(cat => {
    const el = document.getElementById(`count-${cat}`);
    if (el) {
      const n = allAnimals.filter(a => a.category === cat).length;
      el.textContent = `${n} animal${n !== 1 ? 's' : ''}`;
    }
  });
}

// ─── Build Animal Card HTML ───────────────────────────────────────────────────
function buildCard(animal, index = 0) {
  const favs = getFavorites();
  const isFav = favs.includes(animal.id);
  return `
    <article class="animal-card reveal" style="animation-delay:${index * 0.07}s"
             data-id="${animal.id}" role="button" tabindex="0"
             aria-label="View details for ${animal.name}">
      <div class="card-image">
        <img data-src="${animal.image}" src="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 1 1'%3E%3C/svg%3E"
             alt="${animal.name}" loading="lazy" />
        <span class="card-category ${animal.category}">${capitalize(animal.category)}</span>
        <button class="card-fav ${isFav ? 'active' : ''}" data-id="${animal.id}"
                aria-label="${isFav ? 'Remove from' : 'Add to'} favorites"
                title="Favorite">
          <i class="${isFav ? 'fas' : 'far'} fa-heart"></i>
        </button>
      </div>
      <div class="card-body">
        <h3>${animal.name}</h3>
        <div class="card-meta">
          <span><i class="fas fa-map-marker-alt"></i> ${animal.habitat}</span>
          <span><i class="fas fa-utensils"></i> ${animal.diet}</span>
        </div>
        <p class="card-desc">${animal.description}</p>
        <div class="card-footer">
          <span class="card-lifespan"><i class="fas fa-clock"></i> ${animal.lifespan}</span>
          <span class="card-btn">Learn More <i class="fas fa-arrow-right"></i></span>
        </div>
      </div>
    </article>`;
}

function capitalize(str) {
  return str.charAt(0).toUpperCase() + str.slice(1);
}

// ─── Attach Card Events ───────────────────────────────────────────────────────
function attachCardEvents(container) {
  // Open modal on card click (but not fav button)
  container.querySelectorAll('.animal-card').forEach(card => {
    card.addEventListener('click', e => {
      if (e.target.closest('.card-fav')) return;
      const id = parseInt(card.dataset.id);
      openModal(id);
    });
    card.addEventListener('keydown', e => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        const id = parseInt(card.dataset.id);
        openModal(id);
      }
    });
  });

  // Favorite buttons
  container.querySelectorAll('.card-fav').forEach(btn => {
    btn.addEventListener('click', e => {
      e.stopPropagation();
      toggleFavorite(parseInt(btn.dataset.id), btn);
    });
  });
}

// ─── Favorites (localStorage) ─────────────────────────────────────────────────
function getFavorites() {
  return JSON.parse(localStorage.getItem('zoo-favorites') || '[]');
}

function saveFavorites(favs) {
  localStorage.setItem('zoo-favorites', JSON.stringify(favs));
}

function toggleFavorite(id, btn) {
  let favs = getFavorites();
  const idx = favs.indexOf(id);
  if (idx === -1) {
    favs.push(id);
    btn.classList.add('active');
    btn.innerHTML = '<i class="fas fa-heart"></i>';
    btn.setAttribute('aria-label', 'Remove from favorites');
  } else {
    favs.splice(idx, 1);
    btn.classList.remove('active');
    btn.innerHTML = '<i class="far fa-heart"></i>';
    btn.setAttribute('aria-label', 'Add to favorites');
  }
  saveFavorites(favs);
  // Sync modal fav button if open
  const modalFav = document.getElementById('modalFavBtn');
  if (modalFav && parseInt(modalFav.dataset.id) === id) {
    const isFav = favs.includes(id);
    modalFav.classList.toggle('active', isFav);
    modalFav.innerHTML = `<i class="${isFav ? 'fas' : 'far'} fa-heart"></i>`;
  }
}

// ─── Gallery Page ─────────────────────────────────────────────────────────────
function initGalleryPage() {
  const grid = document.getElementById('animalsGrid');
  if (!grid) return;

  // Check URL params for pre-selected category
  const params = new URLSearchParams(window.location.search);
  const cat = params.get('category');
  if (cat) {
    currentFilter = cat;
    const btn = document.querySelector(`.filter-btn[data-filter="${cat}"]`);
    if (btn) {
      document.querySelectorAll('.filter-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
    }
  }

  applyFilters();

  // Search
  const searchInput = document.getElementById('searchInput');
  const clearBtn = document.getElementById('clearSearch');
  if (searchInput) {
    searchInput.addEventListener('input', () => {
      currentSearch = searchInput.value.trim().toLowerCase();
      clearBtn && clearBtn.classList.toggle('visible', currentSearch.length > 0);
      applyFilters();
    });
  }
  if (clearBtn) {
    clearBtn.addEventListener('click', () => {
      searchInput.value = '';
      currentSearch = '';
      clearBtn.classList.remove('visible');
      applyFilters();
    });
  }

  // Filter tabs
  document.querySelectorAll('.filter-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.filter-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      currentFilter = btn.dataset.filter;
      applyFilters();
    });
  });

  // View toggle
  const gridViewBtn = document.getElementById('gridView');
  const listViewBtn = document.getElementById('listView');
  if (gridViewBtn && listViewBtn) {
    gridViewBtn.addEventListener('click', () => {
      grid.classList.remove('list-view');
      gridViewBtn.classList.add('active');
      listViewBtn.classList.remove('active');
    });
    listViewBtn.addEventListener('click', () => {
      grid.classList.add('list-view');
      listViewBtn.classList.add('active');
      gridViewBtn.classList.remove('active');
    });
  }

  // Reset filters button
  const resetBtn = document.getElementById('resetFilters');
  if (resetBtn) {
    resetBtn.addEventListener('click', () => {
      currentFilter = 'all';
      currentSearch = '';
      if (searchInput) searchInput.value = '';
      if (clearBtn) clearBtn.classList.remove('visible');
      document.querySelectorAll('.filter-btn').forEach(b => b.classList.remove('active'));
      document.querySelector('.filter-btn[data-filter="all"]')?.classList.add('active');
      applyFilters();
    });
  }
}

function applyFilters() {
  filteredAnimals = allAnimals.filter(a => {
    const matchCat = currentFilter === 'all' || a.category === currentFilter;
    const matchSearch = !currentSearch ||
      a.name.toLowerCase().includes(currentSearch) ||
      a.habitat.toLowerCase().includes(currentSearch) ||
      a.diet.toLowerCase().includes(currentSearch) ||
      a.category.toLowerCase().includes(currentSearch);
    return matchCat && matchSearch;
  });

  renderGallery();
}

function renderGallery() {
  const grid = document.getElementById('animalsGrid');
  const noResults = document.getElementById('noResults');
  const countEl = document.getElementById('resultCount');
  if (!grid) return;

  if (filteredAnimals.length === 0) {
    grid.innerHTML = '';
    if (noResults) noResults.style.display = 'block';
    if (countEl) countEl.textContent = '0 animals found';
    return;
  }

  if (noResults) noResults.style.display = 'none';
  if (countEl) countEl.textContent = `${filteredAnimals.length} animal${filteredAnimals.length !== 1 ? 's' : ''} found`;

  grid.innerHTML = filteredAnimals.map((a, i) => buildCard(a, i)).join('');
  attachCardEvents(grid);
  lazyLoadImages(grid);
  initScrollReveal();
}

// ─── Modal ────────────────────────────────────────────────────────────────────
function initModal() {
  const overlay = document.getElementById('modalOverlay');
  const closeBtn = document.getElementById('modalClose');
  if (!overlay) return;

  closeBtn?.addEventListener('click', closeModal);
  overlay.addEventListener('click', e => {
    if (e.target === overlay) closeModal();
  });
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape') closeModal();
  });
}

function openModal(id) {
  const animal = allAnimals.find(a => a.id === id);
  if (!animal) return;
  currentModalAnimal = animal;
  currentGalleryIndex = 0;

  const overlay = document.getElementById('modalOverlay');
  const content = document.getElementById('modalContent');
  if (!overlay || !content) return;

  const favs = getFavorites();
  const isFav = favs.includes(animal.id);

  content.innerHTML = buildModalHTML(animal, isFav);
  overlay.classList.add('open');
  document.body.style.overflow = 'hidden';

  // Gallery navigation
  const prevBtn = document.getElementById('galleryPrev');
  const nextBtn = document.getElementById('galleryNext');
  prevBtn?.addEventListener('click', () => changeGalleryImage(-1));
  nextBtn?.addEventListener('click', () => changeGalleryImage(1));

  // Modal fav button
  const modalFav = document.getElementById('modalFavBtn');
  modalFav?.addEventListener('click', () => {
    toggleFavorite(animal.id, modalFav);
    // Sync card fav buttons
    document.querySelectorAll(`.card-fav[data-id="${animal.id}"]`).forEach(btn => {
      const nowFav = getFavorites().includes(animal.id);
      btn.classList.toggle('active', nowFav);
      btn.innerHTML = `<i class="${nowFav ? 'fas' : 'far'} fa-heart"></i>`;
    });
  });
}

function buildModalHTML(animal, isFav) {
  const galleryDots = animal.gallery.map((_, i) =>
    `<span class="gallery-dot ${i === 0 ? 'active' : ''}"></span>`
  ).join('');

  const funFacts = animal.funFacts.map(f =>
    `<li><i class="fas fa-star"></i> ${f}</li>`
  ).join('');

  return `
    <div class="modal-gallery">
      <img id="modalGalleryImg" src="${animal.gallery[0]}" alt="${animal.name}" />
      <div class="gallery-nav">
        <button id="galleryPrev" aria-label="Previous image"><i class="fas fa-chevron-left"></i></button>
        <button id="galleryNext" aria-label="Next image"><i class="fas fa-chevron-right"></i></button>
      </div>
      <div class="gallery-dots" id="galleryDots">${galleryDots}</div>
    </div>
    <div class="modal-body">
      <div class="modal-header">
        <div class="modal-title">
          <h2>${animal.name}</h2>
          <span class="card-category ${animal.category}">${capitalize(animal.category)}</span>
        </div>
        <button class="modal-fav ${isFav ? 'active' : ''}" id="modalFavBtn" data-id="${animal.id}"
                aria-label="${isFav ? 'Remove from' : 'Add to'} favorites">
          <i class="${isFav ? 'fas' : 'far'} fa-heart"></i>
        </button>
      </div>
      <div class="modal-stats">
        <div class="modal-stat">
          <i class="fas fa-map-marker-alt"></i>
          <div><span>Habitat</span><strong>${animal.habitat}</strong></div>
        </div>
        <div class="modal-stat">
          <i class="fas fa-utensils"></i>
          <div><span>Diet</span><strong>${animal.diet}</strong></div>
        </div>
        <div class="modal-stat">
          <i class="fas fa-clock"></i>
          <div><span>Lifespan</span><strong>${animal.lifespan}</strong></div>
        </div>
        <div class="modal-stat">
          <i class="fas fa-tag"></i>
          <div><span>Category</span><strong>${capitalize(animal.category)}</strong></div>
        </div>
      </div>
      <p class="modal-desc">${animal.description}</p>
      <div class="modal-facts">
        <h4><i class="fas fa-lightbulb"></i> Fun Facts</h4>
        <ul>${funFacts}</ul>
      </div>
    </div>`;
}

function changeGalleryImage(dir) {
  if (!currentModalAnimal) return;
  const imgs = currentModalAnimal.gallery;
  currentGalleryIndex = (currentGalleryIndex + dir + imgs.length) % imgs.length;
  const imgEl = document.getElementById('modalGalleryImg');
  if (imgEl) {
    imgEl.style.opacity = '0';
    setTimeout(() => {
      imgEl.src = imgs[currentGalleryIndex];
      imgEl.style.opacity = '1';
    }, 200);
  }
  document.querySelectorAll('.gallery-dot').forEach((dot, i) => {
    dot.classList.toggle('active', i === currentGalleryIndex);
  });
}

function closeModal() {
  const overlay = document.getElementById('modalOverlay');
  if (overlay) overlay.classList.remove('open');
  document.body.style.overflow = '';
  currentModalAnimal = null;
}

// ─── Quiz ─────────────────────────────────────────────────────────────────────
function initQuiz() {
  const nextBtn = document.getElementById('nextQuiz');
  if (!nextBtn) return;
  loadQuizQuestion();
  nextBtn.addEventListener('click', () => {
    quizIndex = (quizIndex + 1) % allAnimals.length;
    quizAnswered = false;
    loadQuizQuestion();
  });
}

function loadQuizQuestion() {
  if (allAnimals.length < 4) return;

  // Pick a random animal
  const shuffled = [...allAnimals].sort(() => Math.random() - 0.5);
  const correct = shuffled[0];
  const options = shuffled.slice(0, 4).map(a => a.name);
  // Ensure correct answer is in options
  if (!options.includes(correct.name)) options[0] = correct.name;
  const shuffledOptions = options.sort(() => Math.random() - 0.5);

  // Update image
  const img = document.getElementById('quizImage');
  const blur = document.getElementById('quizBlur');
  if (img) img.src = correct.image;
  if (blur) blur.classList.remove('revealed');

  // Clues
  const cluesEl = document.getElementById('quizClues');
  if (cluesEl) {
    cluesEl.innerHTML = `
      <div class="quiz-clue"><i class="fas fa-map-marker-alt"></i> Habitat: ${correct.habitat}</div>
      <div class="quiz-clue"><i class="fas fa-utensils"></i> Diet: ${correct.diet}</div>
      <div class="quiz-clue"><i class="fas fa-tag"></i> Category: ${capitalize(correct.category)}</div>`;
  }

  // Options
  const optionsEl = document.getElementById('quizOptions');
  if (optionsEl) {
    optionsEl.innerHTML = shuffledOptions.map(name => `
      <button class="quiz-option" data-answer="${name}">${name}</button>
    `).join('');

    optionsEl.querySelectorAll('.quiz-option').forEach(btn => {
      btn.addEventListener('click', () => {
        if (quizAnswered) return;
        quizAnswered = true;
        const chosen = btn.dataset.answer;
        const resultEl = document.getElementById('quizResult');
        if (blur) blur.classList.add('revealed');

        optionsEl.querySelectorAll('.quiz-option').forEach(b => {
          b.disabled = true;
          if (b.dataset.answer === correct.name) b.classList.add('correct');
          else if (b === btn) b.classList.add('wrong');
        });

        if (chosen === correct.name) {
          quizScore++;
          if (resultEl) {
            resultEl.textContent = '🎉 Correct! Well done!';
            resultEl.className = 'quiz-result correct';
          }
        } else {
          if (resultEl) {
            resultEl.textContent = `❌ It was the ${correct.name}!`;
            resultEl.className = 'quiz-result wrong';
          }
        }
        const scoreEl = document.getElementById('quizScore');
        if (scoreEl) scoreEl.textContent = quizScore;
      });
    });
  }

  // Reset result
  const resultEl = document.getElementById('quizResult');
  if (resultEl) { resultEl.textContent = ''; resultEl.className = 'quiz-result'; }
}

// ─── Contact Form ─────────────────────────────────────────────────────────────
function initContactForm() {
  const form = document.getElementById('contactForm');
  if (!form) return;
  form.addEventListener('submit', e => {
    e.preventDefault();
    const success = document.getElementById('formSuccess');
    if (success) {
      success.classList.add('show');
      form.reset();
      setTimeout(() => success.classList.remove('show'), 4000);
    }
  });
}

// ─── Lazy Loading ─────────────────────────────────────────────────────────────
function lazyLoadImages(container = document) {
  const imgs = container.querySelectorAll('img[data-src]');
  if ('IntersectionObserver' in window) {
    const observer = new IntersectionObserver((entries) => {
      entries.forEach(entry => {
        if (entry.isIntersecting) {
          const img = entry.target;
          img.src = img.dataset.src;
          img.removeAttribute('data-src');
          img.addEventListener('load', () => img.classList.add('loaded'));
          observer.unobserve(img);
        }
      });
    }, { rootMargin: '100px' });
    imgs.forEach(img => observer.observe(img));
  } else {
    // Fallback
    imgs.forEach(img => {
      img.src = img.dataset.src;
      img.removeAttribute('data-src');
      img.classList.add('loaded');
    });
  }
}

// ─── Scroll Reveal ────────────────────────────────────────────────────────────
function initScrollReveal() {
  const els = document.querySelectorAll('.reveal');
  if ('IntersectionObserver' in window) {
    const observer = new IntersectionObserver((entries) => {
      entries.forEach(entry => {
        if (entry.isIntersecting) {
          entry.target.classList.add('visible');
          observer.unobserve(entry.target);
        }
      });
    }, { threshold: 0.1 });
    els.forEach(el => observer.observe(el));
  } else {
    els.forEach(el => el.classList.add('visible'));
  }
}
