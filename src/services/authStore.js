'use strict';

const path = require('path');
const crypto = require('crypto');
const { app } = require('electron');
const { safeReadJson, safeWriteJson } = require('./errorHandler');

const PLANS = {
  free: { id: 'free', name: 'Free', price: '$0', features: ['Basic chat', 'Limited screen captures', 'Standard voice'], badge: null },
  plus: { id: 'plus', name: 'Plus', price: '$20/mo', features: ['Unlimited chat', 'Live screen monitoring', 'Premium voices', 'Priority support'], badge: 'Plus' },
  pro: { id: 'pro', name: 'Pro', price: '$50/mo', features: ['Everything in Plus', 'Advanced screen AI', 'Team folders', 'API access'], badge: 'Pro' },
  enterprise: { id: 'enterprise', name: 'Enterprise', price: 'Custom', features: ['SSO', 'Dedicated support', 'Custom deployment', 'SLA'], badge: 'Enterprise' },
};

function hashPassword(password) {
  return crypto.createHash('sha256').update(String(password)).digest('hex');
}

class AuthStore {
  constructor() {
    this.filePath = path.join(app.getPath('userData'), 'auth.json');
    this.usersPath = path.join(app.getPath('userData'), 'users.json');
    this.session = null;
    this.users = {};
    this.load();
  }

  load() {
    this.session = safeReadJson(this.filePath, null);
    this.users = safeReadJson(this.usersPath, {});
  }

  persist() {
    safeWriteJson(this.filePath, this.session);
  }

  persistUsers() {
    safeWriteJson(this.usersPath, this.users);
  }

  isLoggedIn() {
    return Boolean(this.session?.email);
  }

  getSession() {
    return this.session ? { ...this.session } : null;
  }

  signUp({ name, email, password }) {
    if (!email || !password) throw new Error('Email and password required.');
    if (password.length < 6) throw new Error('Password must be at least 6 characters.');
    const key = email.toLowerCase().trim();
    if (this.users[key]) throw new Error('An account with this email already exists.');
    this.users[key] = {
      name: name || email.split('@')[0],
      email: key,
      passwordHash: hashPassword(password),
      provider: 'email',
      plan: 'free',
      createdAt: new Date().toISOString(),
    };
    this.persistUsers();
    this.session = {
      id: `user_${Date.now()}`,
      name: this.users[key].name,
      email: key,
      avatar: null,
      provider: 'email',
      verified: false,
      plan: 'free',
      createdAt: this.users[key].createdAt,
    };
    this.persist();
    return this.getSession();
  }

  signIn({ email, password }) {
    if (!email || !password) throw new Error('Email and password required.');
    const key = email.toLowerCase().trim();
    const user = this.users[key];
    if (!user || user.passwordHash !== hashPassword(password)) {
      throw new Error('Invalid email or password.');
    }
    this.session = {
      id: user.id || `user_${Date.now()}`,
      name: user.name,
      email: key,
      avatar: user.avatar || null,
      provider: 'email',
      verified: true,
      plan: user.plan || this.session?.plan || 'free',
      createdAt: user.createdAt || new Date().toISOString(),
    };
    this.persist();
    return this.getSession();
  }

  oauthSignIn(provider, profile) {
    const email = (profile.email || '').toLowerCase();
    this.session = {
      id: `user_${Date.now()}`,
      name: profile.name || `${provider} User`,
      email: email || `${provider}@screenpilot.local`,
      avatar: profile.avatar || null,
      provider,
      verified: true,
      plan: this.session?.plan || 'free',
      createdAt: new Date().toISOString(),
    };
    if (email) {
      this.users[email] = {
        ...(this.users[email] || {}),
        name: this.session.name,
        email,
        avatar: profile.avatar,
        provider,
        plan: this.session.plan,
      };
      this.persistUsers();
    }
    this.persist();
    return this.getSession();
  }

  logout() {
    this.session = null;
    this.persist();
  }

  updateProfile(partial) {
    if (!this.session) return null;
    this.session = { ...this.session, ...partial };
    if (this.session.email && this.users[this.session.email]) {
      this.users[this.session.email] = { ...this.users[this.session.email], ...partial };
      this.persistUsers();
    }
    this.persist();
    return this.getSession();
  }

  setPlan(planId) {
    if (!PLANS[planId]) throw new Error('Invalid plan.');
    if (!this.session) {
      this.session = { id: 'guest', name: 'Guest', email: '', plan: planId, provider: 'guest', verified: false };
    } else {
      this.session.plan = planId;
    }
    this.persist();
    return this.getSession();
  }
}

class SubscriptionStore {
  getPlans() { return Object.values(PLANS); }
  isPremiumFeature(feature, plan) {
    const premiumFeatures = ['live_monitor', 'premium_voices', 'unlimited_chats', 'export'];
    if (!premiumFeatures.includes(feature)) return false;
    return plan === 'free';
  }
}

let authInstance = null;
let subInstance = null;

function getAuthStore() {
  if (!authInstance) authInstance = new AuthStore();
  return authInstance;
}

function getSubscriptionStore() {
  if (!subInstance) subInstance = new SubscriptionStore();
  return subInstance;
}

module.exports = { AuthStore, SubscriptionStore, getAuthStore, getSubscriptionStore, PLANS };
