import { chromium } from 'playwright';
import path from 'path';
import fs from 'fs';

const SCREENSHOTS_DIR = 'C:\\Users\\impat\\AppData\\Local\\Temp\\opencode\\orchestrator-screenshots';
const APP_URL = 'http://localhost:5173';

const ADMIN_EMAIL = 'yngpattos@gmail.com';
const ADMIN_PASSWORD = 'Sudoroot10';
const AGENT_EMAIL = 'testagent@opslab.com';
const AGENT_PASSWORD = 'TestAgent123!';

async function screenshot(page, name) {
  const filepath = path.join(SCREENSHOTS_DIR, `${name}.png`);
  await page.screenshot({ path: filepath, fullPage: true });
  console.log(`  Screenshot saved: ${name}.png`);
  return filepath;
}

async function waitForPageLoad(page, timeout = 10000) {
  try {
    await page.waitForLoadState('networkidle', { timeout: 8000 });
  } catch {}
  await page.waitForTimeout(1500);
}

async function login(page, email, password) {
  await page.goto(`${APP_URL}/login`);
  await waitForPageLoad(page);
  
  // Debug: check login page elements
  const html = await page.content();
  const hasEmail = html.includes('email') || html.includes('Email');
  const hasPassword = html.includes('password') || html.includes('Password');
  console.log(`  Login page loaded, has email field: ${hasEmail}, has password field: ${hasPassword}`);
  
  // Try various selectors for email field
  const emailSelectors = [
    'input[type="email"]',
    'input[name="email"]',
    'input[placeholder*="email" i]',
    'input[id*="email" i]',
    'input[autocomplete="email"]'
  ];
  
  const passwordSelectors = [
    'input[type="password"]',
    'input[name="password"]',
    'input[placeholder*="password" i]',
    'input[id*="password" i]'
  ];
  
  for (const sel of emailSelectors) {
    const el = await page.$(sel);
    if (el) {
      await el.fill(email);
      console.log(`  Filled email using: ${sel}`);
      break;
    }
  }
  
  for (const sel of passwordSelectors) {
    const el = await page.$(sel);
    if (el) {
      await el.fill(password);
      console.log(`  Filled password using: ${sel}`);
      break;
    }
  }
  
  // Try clicking submit button
  const submitSelectors = [
    'button[type="submit"]',
    'button:has-text("Sign In")',
    'button:has-text("Login")',
    'button:has-text("Log in")',
    'button:has-text("Continue")',
    'form button'
  ];
  
  for (const sel of submitSelectors) {
    const el = await page.$(sel);
    if (el && await el.isVisible()) {
      await el.click();
      console.log(`  Clicked submit using: ${sel}`);
      break;
    }
  }
  
  await waitForPageLoad(page);
  console.log(`  After login URL: ${page.url()}`);
}

async function getVisibleText(page) {
  return page.evaluate(() => {
    const body = document.querySelector('body');
    return body ? body.innerText.substring(0, 3000) : '';
  });
}

// ============== ADMIN ANALYSIS ==============
async function analyzeAdmin(page) {
  console.log('\n========== ADMIN EXPERIENCE ==========');
  
  // 1. Login
  console.log('\n--- Logging in as admin ---');
  await login(page, ADMIN_EMAIL, ADMIN_PASSWORD);
  await waitForPageLoad(page);
  console.log('  Current URL:', page.url());
  await screenshot(page, 'admin-dashboard');
  
  const adminText = await getVisibleText(page);
  console.log('  Dashboard content preview:', adminText.substring(0, 800));
  
  // 2. Companies page
  console.log('\n--- Companies Page ---');
  await page.goto(`${APP_URL}/companies`);
  await waitForPageLoad(page);
  const companiesText = await getVisibleText(page);
  console.log('  Content:', companiesText.substring(0, 1000));
  await screenshot(page, 'admin-companies');
  
  // Check for create button
  const createBtns = await page.$$('button, a');
  const btnTexts = [];
  for (const btn of createBtns) {
    const text = await btn.textContent();
    if (text && (text.toLowerCase().includes('add') || text.toLowerCase().includes('new') || text.toLowerCase().includes('create') || text.toLowerCase().includes('company'))) {
      btnTexts.push(text.trim());
    }
  }
  console.log('  Action buttons found:', btnTexts);
  
  // Check for company detail links
  const companyLinks = await page.$$('a[href*="/companies/"]');
  console.log('  Company detail links:', companyLinks.length);
  
  if (companyLinks.length > 0) {
    try {
      await companyLinks[0].click();
      await waitForPageLoad(page);
      console.log('  Company Detail URL:', page.url());
      const detailText = await getVisibleText(page);
      console.log('  Detail content:', detailText.substring(0, 1000));
      await screenshot(page, 'admin-company-detail');
    } catch (err) {
      console.log('  Could not click company link:', err.message);
    }
  }
  
  // 3. Campaigns
  console.log('\n--- Campaigns Page ---');
  await page.goto(`${APP_URL}/campaigns`);
  await waitForPageLoad(page);
  const campaignsText = await getVisibleText(page);
  console.log('  Content:', campaignsText.substring(0, 800));
  await screenshot(page, 'admin-campaigns');
  
  // 4. Reports
  console.log('\n--- Reports Page ---');
  await page.goto(`${APP_URL}/reports`);
  await waitForPageLoad(page);
  const reportsText = await getVisibleText(page);
  console.log('  Content:', reportsText.substring(0, 800));
  await screenshot(page, 'admin-reports');
  
  // 5. Team
  console.log('\n--- Team Page ---');
  await page.goto(`${APP_URL}/team`);
  await waitForPageLoad(page);
  const teamText = await getVisibleText(page);
  console.log('  Content:', teamText.substring(0, 800));
  await screenshot(page, 'admin-team');
  
  // 6. Leads
  console.log('\n--- Leads Page ---');
  await page.goto(`${APP_URL}/leads`);
  await waitForPageLoad(page);
  const leadsText = await getVisibleText(page);
  console.log('  Content:', leadsText.substring(0, 800));
  await screenshot(page, 'admin-leads');
  
  // 7. Interactions
  console.log('\n--- Interactions Page ---');
  await page.goto(`${APP_URL}/interactions`);
  await waitForPageLoad(page);
  const interactionsText = await getVisibleText(page);
  console.log('  Content:', interactionsText.substring(0, 800));
  await screenshot(page, 'admin-interactions');
  
  // 8. Tasks
  console.log('\n--- Tasks Page ---');
  await page.goto(`${APP_URL}/tasks`);
  await waitForPageLoad(page);
  const tasksText = await getVisibleText(page);
  console.log('  Content:', tasksText.substring(0, 800));
  await screenshot(page, 'admin-tasks');
  
  return {
    companies: companiesText,
    companyDetail: adminText,
    campaigns: campaignsText,
    reports: reportsText,
    team: teamText,
    leads: leadsText,
    interactions: interactionsText,
    tasks: tasksText
  };
}

// ============== AGENT ANALYSIS ==============
async function analyzeAgent(page) {
  console.log('\n========== AGENT EXPERIENCE ==========');
  
  // Logout first
  console.log('\n--- Navigating to login page for agent login ---');
  await page.goto(`${APP_URL}/login`);
  await waitForPageLoad(page);
  
  // Login as agent
  console.log('\n--- Logging in as agent ---');
  await login(page, AGENT_EMAIL, AGENT_PASSWORD);
  await waitForPageLoad(page);
  console.log('  Current URL:', page.url());
  
  // Check agent dashboard
  const agentDashText = await getVisibleText(page);
  console.log('  Agent Dashboard content:', agentDashText.substring(0, 1500));
  await screenshot(page, 'agent-dashboard');
  
  // 2. Leads
  console.log('\n--- Agent Leads ---');
  await page.goto(`${APP_URL}/leads`);
  await waitForPageLoad(page);
  const agentLeadsText = await getVisibleText(page);
  console.log('  Content:', agentLeadsText.substring(0, 800));
  await screenshot(page, 'agent-leads');
  
  // 3. Interactions
  console.log('\n--- Agent Interactions ---');
  await page.goto(`${APP_URL}/interactions`);
  await waitForPageLoad(page);
  const agentInteractionsText = await getVisibleText(page);
  console.log('  Content:', agentInteractionsText.substring(0, 800));
  await screenshot(page, 'agent-interactions');
  
  // 4. Tasks
  console.log('\n--- Agent Tasks ---');
  await page.goto(`${APP_URL}/tasks`);
  await waitForPageLoad(page);
  const agentTasksText = await getVisibleText(page);
  console.log('  Content:', agentTasksText.substring(0, 800));
  await screenshot(page, 'agent-tasks');
  
  // 5. Test admin page access blocking
  console.log('\n--- Testing admin-only page access ---');
  
  const adminPages = [
    { route: '/companies', name: 'companies' },
    { route: '/reports', name: 'reports' },
    { route: '/team', name: 'team' },
    { route: '/campaigns', name: 'campaigns' }
  ];
  
  for (const { route, name } of adminPages) {
    await page.goto(`${APP_URL}${route}`);
    await waitForPageLoad(page);
    const text = await getVisibleText(page);
    const isBlocked = text.toLowerCase().includes('not found') || text.toLowerCase().includes('unauthorized') || text.toLowerCase().includes('access denied') || text.toLowerCase().includes('permission') || text.toLowerCase().includes('go back') || text.toLowerCase().includes('page not found');
    console.log(`  /${name} access: ${isBlocked ? 'BLOCKED' : 'ALLOWED (or fallback)'}`);
    await screenshot(page, `agent-blocked-${name}`);
  }
  
  // 6. Settings
  console.log('\n--- Agent Settings ---');
  await page.goto(`${APP_URL}/settings`);
  await waitForPageLoad(page);
  const settingsText = await getVisibleText(page);
  console.log('  Settings:', settingsText.substring(0, 500));
  await screenshot(page, 'agent-settings');
  
  return {
    dashboard: agentDashText,
    leads: agentLeadsText,
    interactions: agentInteractionsText,
    tasks: agentTasksText,
    settings: settingsText
  };
}

// ============== MAIN ==============
async function main() {
  console.log('Starting OpsCore CRM Analysis...\n');
  console.log('Screenshots directory:', SCREENSHOTS_DIR);
  
  const browser = await chromium.launch({ 
    headless: true,
    args: ['--no-sandbox', '--disable-setuid-sandbox']
  });
  
  const context = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    ignoreHTTPSErrors: true
  });
  
  const page = await context.newPage();
  
  try {
    const adminData = await analyzeAdmin(page);
    const agentData = await analyzeAgent(page);
    
    console.log('\n========== ANALYSIS COMPLETE ==========');
    
    // Save raw data
    fs.writeFileSync('C:\\Users\\impat\\AppData\\Local\\Temp\\opencode\\raw_data.json', JSON.stringify({
      admin: adminData,
      agent: agentData
    }, null, 2));
    
    // List all screenshots
    const files = fs.readdirSync(SCREENSHOTS_DIR);
    console.log('\nScreenshots captured:');
    files.forEach(f => console.log(`  - ${f}`));
    
  } catch (err) {
    console.error('Error during analysis:', err.message);
    console.error(err.stack);
    try {
      await page.screenshot({ path: path.join(SCREENSHOTS_DIR, 'error-state.png'), fullPage: true });
    } catch {}
  } finally {
    await browser.close();
  }
}

main().catch(console.error);
