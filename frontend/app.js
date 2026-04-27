let currentUser = localStorage.getItem('fitai_username');
const API_URL = window.location.port === '3000' ? '/api' : `http://${window.location.hostname}:3000/api`;

// DOM Elements
const authScreen = document.getElementById('auth-screen');
const mainApp = document.getElementById('main-app');
const btnShowLogin = document.getElementById('btn-show-login');
const btnShowSignup = document.getElementById('btn-show-signup');
const loginFormAuth = document.getElementById('login-form');
const signupFormAuth = document.getElementById('signup-form');
const btnLogout = document.getElementById('btn-logout');
const userDisplay = document.getElementById('current-user-display');

// Initialize State
if(currentUser) {
  showApp();
} else {
  showAuth();
}

function showApp() {
  authScreen.style.display = 'none';
  mainApp.style.display = 'flex';
  
  if (currentUser) {
    userDisplay.textContent = '👋 ' + currentUser;
    userDisplay.style.display = 'block';
  }
  
  loadProfile();
  
  // reset to dashboard tab
  document.querySelectorAll('.bottom-nav .nav-item').forEach(t => t.classList.remove('active'));
  document.querySelectorAll('.tab-content').forEach(c => c.classList.remove('active'));
  document.querySelector('.bottom-nav .nav-item[data-tab="progress"]').classList.add('active');
  document.getElementById('progress').classList.add('active');
  
  loadProgress(); // Fetch data for the default view
}

function showAuth() {
  authScreen.style.display = 'flex';
  mainApp.style.display = 'none';
  document.getElementById('login-username').value = '';
  document.getElementById('login-password').value = '';
  document.getElementById('signup-username').value = '';
  document.getElementById('signup-password').value = '';
}

// Auth Tabs
btnShowLogin.addEventListener('click', () => {
  btnShowLogin.classList.add('active');
  btnShowSignup.classList.remove('active');
  loginFormAuth.classList.add('active');
  signupFormAuth.classList.remove('active');
});

btnShowSignup.addEventListener('click', () => {
  btnShowSignup.classList.add('active');
  btnShowLogin.classList.remove('active');
  signupFormAuth.classList.add('active');
  loginFormAuth.classList.remove('active');
});

// Toast notification
function showToast(message, isError = false) {
  const toast = document.getElementById('toast');
  toast.textContent = message;
  toast.className = `toast show ${isError ? 'error' : ''}`;
  setTimeout(() => {
    toast.className = 'toast';
  }, 3000);
}

// Helper for fetch headers
function getHeaders() {
  return {
    'Content-Type': 'application/json',
    'x-username': currentUser || ''
  };
}

// Signup
signupFormAuth.addEventListener('submit', async (e) => {
  e.preventDefault();
  const username = document.getElementById('signup-username').value;
  const password = document.getElementById('signup-password').value;
  
  try {
    const res = await fetch(`${API_URL}/auth/signup`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username, password })
    });
    const data = await res.json();
    if(res.ok) {
      showToast("Account created! Please log in.");
      btnShowLogin.click();
    } else {
      showToast(data.error, true);
    }
  } catch(e) {
    showToast("Failed to sign up", true);
  }
});

// Login
loginFormAuth.addEventListener('submit', async (e) => {
  e.preventDefault();
  const username = document.getElementById('login-username').value;
  const password = document.getElementById('login-password').value;
  
  try {
    const res = await fetch(`${API_URL}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username, password })
    });
    const data = await res.json();
    if(res.ok) {
      currentUser = data.username;
      localStorage.setItem('fitai_username', currentUser);
      showToast(data.message);
      showApp();
    } else {
      showToast(data.error, true);
    }
  } catch(e) {
    showToast("Failed to log in", true);
  }
});

// Profile View/Edit Toggle
const viewMode = document.getElementById('profile-view-mode');
const editMode = document.getElementById('profile-form');

document.getElementById('btn-edit-profile').addEventListener('click', () => {
  viewMode.style.display = 'none';
  editMode.style.display = 'flex';
});

document.getElementById('btn-cancel-edit').addEventListener('click', () => {
  editMode.style.display = 'none';
  viewMode.style.display = 'flex';
});

// Logout
document.getElementById('btn-logout').addEventListener('click', () => {
  currentUser = null;
  localStorage.removeItem('fitai_username');
  
  // Clear forms
  document.getElementById('name').value = '';
  document.getElementById('age').value = '';
  document.getElementById('stat-workouts').textContent = '0';
  document.getElementById('stat-minutes').textContent = '0';
  document.getElementById('workout-list').innerHTML = '';
  if(chartInstance) chartInstance.destroy();
  
  showAuth();
});

// Tab Navigation (Bottom Nav)
const tabs = document.querySelectorAll('.bottom-nav .nav-item');
const tabContents = document.querySelectorAll('.tab-content');

tabs.forEach(tab => {
  tab.addEventListener('click', () => {
    tabs.forEach(t => t.classList.remove('active'));
    tabContents.forEach(c => c.classList.remove('active'));
    
    tab.classList.add('active');
    document.getElementById(tab.dataset.tab).classList.add('active');
    
    if(tab.dataset.tab === 'progress') {
      loadProgress();
    }
  });
});

// Set default date
document.getElementById('date').valueAsDate = new Date();

// Profile setup
editMode.addEventListener('submit', async (e) => {
  e.preventDefault();
  
  const age = document.getElementById('age').value;
  if(parseInt(age) < 14) {
    showToast("This app is not suitable for children.", true);
    return;
  }

  const profile = {
    name: document.getElementById('name').value,
    age: age,
    goal: document.getElementById('goal').value,
    level: document.getElementById('level').value,
    height: document.getElementById('height').value,
    weight: document.getElementById('weight').value,
    preferredWorkout: document.getElementById('preferredWorkout').value,
    dailyTarget: document.getElementById('dailyTarget').value
  };

  try {
    const res = await fetch(`${API_URL}/profile`, {
      method: 'POST',
      headers: getHeaders(),
      body: JSON.stringify(profile)
    });
    
    const data = await res.json();
    if(res.ok) {
      showToast(data.message);
      loadProfile(); // Refresh the view mode UI
      document.getElementById('btn-cancel-edit').click(); // switch back to view
    } else {
      showToast(data.error, true);
    }
  } catch (error) {
    showToast("Failed to save profile", true);
  }
});

// Load profile
async function loadProfile() {
  if(!currentUser) return;
  try {
    const res = await fetch(`${API_URL}/profile`, { headers: getHeaders() });
    const profile = await res.json();
    if(profile && profile.name) {
      // populate form
      document.getElementById('name').value = profile.name || '';
      document.getElementById('age').value = profile.age || '';
      document.getElementById('goal').value = profile.goal || 'Stay Active';
      document.getElementById('level').value = profile.level || 'Beginner';
      document.getElementById('height').value = profile.height || '';
      document.getElementById('weight').value = profile.weight || '';
      document.getElementById('preferredWorkout').value = profile.preferredWorkout || 'Cardio';
      document.getElementById('dailyTarget').value = profile.dailyTarget || '';

      // populate view mode
      document.getElementById('view-name').textContent = profile.name;
      document.getElementById('view-age').textContent = profile.age;
      document.getElementById('view-goal').textContent = profile.goal;
      document.getElementById('view-level').textContent = profile.level;
      document.getElementById('view-height').textContent = profile.height || '-';
      document.getElementById('view-weight').textContent = profile.weight || '-';
      document.getElementById('view-workout').textContent = profile.preferredWorkout || '-';
      document.getElementById('view-target').textContent = profile.dailyTarget ? profile.dailyTarget + ' mins' : '-';
    }
  } catch (error) {
    console.log("No profile found");
  }
}

// Log Workout
const workoutForm = document.getElementById('workout-form');
workoutForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  
  const workout = {
    date: document.getElementById('date').value,
    type: document.getElementById('type').value,
    duration: document.getElementById('duration').value,
    intensity: document.getElementById('intensity').value,
    feel: document.getElementById('feel').value,
    notes: document.getElementById('notes').value
  };

  try {
    const res = await fetch(`${API_URL}/workouts`, {
      method: 'POST',
      headers: getHeaders(),
      body: JSON.stringify(workout)
    });
    
    if(res.ok) {
      showToast("Workout logged successfully!");
      document.getElementById('duration').value = '';
      document.getElementById('notes').value = '';
    } else {
      const data = await res.json();
      showToast(data.error || "Failed to log workout", true);
    }
  } catch (error) {
    showToast("Failed to log workout", true);
  }
});

let chartInstance = null;

// Load Progress
async function loadProgress() {
  try {
    const res = await fetch(`${API_URL}/workouts`, { headers: getHeaders() });
    const workouts = await res.json();
    
    // Stats
    document.getElementById('stat-workouts').textContent = workouts.length;
    const totalMins = workouts.reduce((sum, w) => sum + parseInt(w.duration), 0);
    document.getElementById('stat-minutes').textContent = totalMins;
    const avgMins = workouts.length ? Math.round(totalMins / workouts.length) : 0;
    document.getElementById('stat-avg-duration').textContent = avgMins + ' min';
    
    // Activity Breakdown
    const breakdown = {};
    workouts.forEach(w => {
      if(!breakdown[w.type]) breakdown[w.type] = { count: 0, mins: 0 };
      breakdown[w.type].count += 1;
      breakdown[w.type].mins += parseInt(w.duration);
    });
    
    const breakdownEl = document.getElementById('activity-breakdown');
    breakdownEl.innerHTML = '';
    Object.keys(breakdown).forEach(type => {
       const div = document.createElement('div');
       div.style.cssText = 'background: rgba(255,255,255,0.05); padding: 1rem; border-radius: 12px; border: 1px solid rgba(255,255,255,0.1); text-align: center;';
       div.innerHTML = `<div style="font-weight: 600; color: var(--accent); margin-bottom: 0.5rem;">${type}</div>
                        <div style="font-size: 0.9rem; color: var(--text-secondary);">${breakdown[type].count} sessions</div>
                        <div style="font-size: 0.9rem; color: var(--text-secondary);">${breakdown[type].mins} mins</div>`;
       breakdownEl.appendChild(div);
    });
    
    // List
    const list = document.getElementById('workout-list');
    list.innerHTML = '';
    
    if(workouts.length === 0) {
      list.innerHTML = '<p style="color: var(--text-secondary); text-align: center;">No workouts logged yet.</p>';
    } else {
      workouts.forEach(w => {
        const item = document.createElement('div');
        item.className = 'workout-item';
        item.innerHTML = `
          <div class="workout-info">
            <h4>${w.type} - ${w.duration} min</h4>
            <p>${w.date} • Intensity: ${w.intensity} • Felt: ${w.feel}</p>
          </div>
          <button class="delete-btn" onclick="deleteWorkout('${w.id}')">Delete</button>
        `;
        list.appendChild(item);
      });
    }

    // Chart
    window.currentWorkouts = workouts;
    updateChart(workouts, document.getElementById('chart-filter').value);
  } catch (error) {
    console.error("Failed to load progress", error);
  }
}

// Make globally available for inline onclick
window.deleteWorkout = async function(id) {
  if(!confirm("Delete this workout?")) return;
  try {
    const res = await fetch(`${API_URL}/workouts/${id}`, { 
      method: 'DELETE',
      headers: getHeaders()
    });
    if(res.ok) {
      showToast("Workout deleted");
      loadProgress();
    } else {
      showToast("Failed to delete", true);
    }
  } catch (error) {
    showToast("Failed to delete", true);
  }
}

document.getElementById('chart-filter').addEventListener('change', (e) => {
  if (window.currentWorkouts) {
     updateChart(window.currentWorkouts, e.target.value);
  }
});

// Simple Bar Chart
function updateChart(workouts, filter = 'All') {
  const ctx = document.getElementById('progressChart').getContext('2d');
  
  const filteredWorkouts = filter === 'All' ? workouts : workouts.filter(w => w.type === filter);
  
  const uniqueDates = Array.from(new Set(filteredWorkouts.map(w => w.date))).sort((a, b) => new Date(a) - new Date(b));
  const labels = uniqueDates.map(d => {
    const [y, m, day] = d.split('-');
    return `${m}/${day}`;
  });

  const activityColors = {
    'Running': '#ef4444',
    'Gym': '#3b82f6',
    'Yoga': '#10b981',
    'Walking': '#f59e0b',
    'Other': '#8b5cf6'
  };

  const types = ['Running', 'Gym', 'Yoga', 'Walking', 'Other'];
  const datasets = [];

  types.forEach(type => {
    const data = uniqueDates.map(date => {
      const workoutsOnDate = filteredWorkouts.filter(w => w.date === date && w.type === type);
      return workoutsOnDate.reduce((sum, w) => sum + parseInt(w.duration), 0);
    });
    
    if (data.some(val => val > 0)) {
      datasets.push({
        label: type,
        data: data,
        backgroundColor: activityColors[type] || '#ffffff',
        borderRadius: 4
      });
    }
  });

  const totalMins = filteredWorkouts.reduce((sum, w) => sum + parseInt(w.duration), 0);
  const avgMins = filteredWorkouts.length ? totalMins / filteredWorkouts.length : 0;
  
  if (datasets.length > 0) {
    datasets.push({
      type: 'line',
      label: 'Avg Time',
      data: uniqueDates.map(() => avgMins),
      borderColor: 'rgba(255, 255, 255, 0.8)',
      borderWidth: 2,
      borderDash: [5, 5],
      pointRadius: 0,
      fill: false
    });
  }

  if(chartInstance) {
    chartInstance.destroy();
  }

  chartInstance = new Chart(ctx, {
    type: 'bar',
    data: {
      labels: labels,
      datasets: datasets
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      scales: {
        x: { 
          stacked: true, 
          grid: { display: false }, 
          ticks: { color: '#94a3b8' } 
        },
        y: { 
          stacked: true, 
          beginAtZero: true, 
          grid: { color: 'rgba(255,255,255,0.1)' }, 
          ticks: { color: '#94a3b8' } 
        }
      },
      plugins: {
        legend: { 
          display: true, 
          labels: { color: '#e2e8f0' } 
        }
      }
    }
  });
}

// AI Recommendation
document.getElementById('get-ai-btn').addEventListener('click', async () => {
  const aiBox = document.getElementById('ai-box');
  const aiContent = document.getElementById('ai-content');
  
  aiBox.classList.add('visible');
  aiContent.innerHTML = 'Analyzing your profile and history... <br><small>This may take a few seconds.</small>';
  
  try {
    const res = await fetch(`${API_URL}/ai-recommendation`, { 
      method: 'POST',
      headers: getHeaders()
    });
    const data = await res.json();
    
    if(res.ok) {
      let text = data.recommendation;
      if (text.includes("Disclaimer:")) {
        const parts = text.split("Disclaimer:");
        text = parts[0] + `<div class="disclaimer-text">Disclaimer: ${parts[1]}</div>`;
      }
      aiContent.innerHTML = text;
    } else {
      aiContent.innerHTML = `<span style="color: var(--danger)">${data.error}</span>`;
    }
  } catch (error) {
    aiContent.innerHTML = `<span style="color: var(--danger)">Failed to connect to AI service.</span>`;
  }
});

// AI Planner Modal Logic
const btnAiPlanner = document.getElementById('btn-ai-planner');
const aiPlanModal = document.getElementById('ai-plan-modal');
const btnClosePlanModal = document.getElementById('btn-close-plan-modal');
const aiPlanForm = document.getElementById('ai-plan-form');
const aiPlanResult = document.getElementById('ai-plan-result');
const btnGeneratePlan = document.getElementById('btn-generate-plan');

if (btnAiPlanner) {
  btnAiPlanner.addEventListener('click', async () => {
    aiPlanModal.style.display = 'flex';
    aiPlanResult.style.display = 'none';
    aiPlanResult.textContent = '';
    
    // Auto-fill from profile
    if (currentUser) {
      try {
        const res = await fetch(`${API_URL}/profile`, { headers: getHeaders() });
        const profile = await res.json();
        if(profile) {
          if(profile.weight) document.getElementById('plan-current-wt').value = profile.weight;
          if(profile.height) document.getElementById('plan-height').value = profile.height;
          if(profile.age) document.getElementById('plan-age').value = profile.age;
        }
      } catch (e) {}
    }
  });
}

if (btnClosePlanModal) {
  btnClosePlanModal.addEventListener('click', () => {
    aiPlanModal.style.display = 'none';
  });
}

if (aiPlanForm) {
  aiPlanForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    
    const payload = {
      currentWeight: document.getElementById('plan-current-wt').value,
      targetWeight: document.getElementById('plan-target-wt').value,
      height: document.getElementById('plan-height').value,
      age: document.getElementById('plan-age').value,
      targetTimeframe: document.getElementById('plan-timeframe').value,
      specificGoal: document.getElementById('plan-goal').value
    };

    btnGeneratePlan.textContent = '⏳ Processing...';
    btnGeneratePlan.disabled = true;
    aiPlanResult.style.display = 'block';
    aiPlanResult.textContent = 'Analyzing your data and building a custom schedule...';

    try {
      const res = await fetch(`${API_URL}/ai-plan`, {
        method: 'POST',
        headers: getHeaders(),
        body: JSON.stringify(payload)
      });
      
      const data = await res.json();
      if(res.ok) {
        aiPlanResult.textContent = data.plan;
      } else {
        aiPlanResult.textContent = "Error: " + data.error;
      }
    } catch (error) {
      aiPlanResult.textContent = "Failed to connect to the AI service.";
    } finally {
      btnGeneratePlan.textContent = '✨ Generate Plan';
      btnGeneratePlan.disabled = false;
    }
  });
}
