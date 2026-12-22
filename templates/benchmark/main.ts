import '@aegis-bench/site/style.css';
import { startBenchmark, type LandingPage } from '@aegis-bench/site';
import config from './benchmark.config';

const pages = import.meta.glob<LandingPage>('./landing/*.mdx', { eager: true, import: 'default' });
try {
  await startBenchmark(config, {
    'zh-CN': pages['./landing/zh-CN.mdx'],
    en: pages['./landing/en.mdx'],
  }, import.meta.env.BASE_URL);
} catch (error) {
  document.body.textContent = error instanceof Error ? error.message : String(error);
  throw error;
}
