import { build, version as esbuildVersion } from 'esbuild';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { writeDetailDocument } from './readme.mjs';

const projectRoot = fileURLToPath(new URL('../', import.meta.url));
const icons = [
  ['folder', 'Папка', '文件夹', 'フォルダー', 'Carpeta', 'Dossier', 'Ordner', 'Pasta'],
  ['code', 'Код', '代码', 'コード', 'Código', 'Code', 'Code', 'Código'],
  ['terminal', 'Терминал', '终端', 'ターミナル', 'Terminal', 'Terminal', 'Terminal', 'Terminal'],
  ['server', 'Сервер', '服务器', 'サーバー', 'Servidor', 'Serveur', 'Server', 'Servidor'],
  ['database', 'База данных', '数据库', 'データベース', 'Base de datos', 'Base de données', 'Datenbank', 'Banco de dados'],
  ['network', 'Сеть', '网络', 'ネットワーク', 'Red', 'Réseau', 'Netzwerk', 'Rede'],
  ['cloud', 'Облако', '云', 'クラウド', 'Nube', 'Nuage', 'Wolke', 'Nuvem'],
  ['cpu', 'Процессор', '处理器', 'プロセッサー', 'Procesador', 'Processeur', 'Prozessor', 'Processador'],
  ['bot', 'Робот', '机器人', 'ロボット', 'Robot', 'Robot', 'Roboter', 'Robô', 'агент 智能体 エージェント agente agent'],
  ['wrench', 'Гаечный ключ', '扳手', 'レンチ', 'Llave inglesa', 'Clé plate', 'Schraubenschlüssel', 'Chave de boca', 'инструменты 工具 ツール herramientas outils Werkzeuge ferramentas'],
  ['settings', 'Шестерёнка', '齿轮', '歯車', 'Engranaje', 'Roue dentée', 'Zahnrad', 'Engrenagem', 'настройки 设置 設定 configuración parámetros paramètres Einstellungen configurações'],
  ['shield', 'Щит', '盾牌', '盾', 'Escudo', 'Bouclier', 'Schild', 'Escudo', 'защита 安全 保護 protección protection Schutz proteção'],
  ['lock', 'Замок', '锁', '南京錠', 'Candado', 'Cadenas', 'Schloss', 'Cadeado'],
  ['key-round', 'Ключ', '钥匙', '鍵', 'Llave', 'Clé', 'Schlüssel', 'Chave'],
  ['home', 'Дом', '房屋', '家', 'Casa', 'Maison', 'Haus', 'Casa'],
  ['briefcase', 'Портфель', '公文包', 'ブリーフケース', 'Maletín', 'Porte-documents', 'Aktentasche', 'Maleta', 'работа 工作 仕事 trabajo travail Arbeit trabalho'],
  ['building-2', 'Здание', '办公楼', 'ビル', 'Edificio', 'Immeuble', 'Bürogebäude', 'Prédio', 'компания 公司 会社 empresa entreprise Firma'],
  ['rocket', 'Ракета', '火箭', 'ロケット', 'Cohete', 'Fusée', 'Rakete', 'Foguete'],
  ['flask-conical', 'Колба', '锥形瓶', '三角フラスコ', 'Matraz', 'Fiole', 'Laborkolben', 'Frasco de laboratório', 'исследование 实验 研究 実験 investigación recherche Forschung pesquisa'],
  ['book-open', 'Книга', '书本', '開いた本', 'Libro abierto', 'Livre ouvert', 'Buch', 'Livro aberto'],
  ['notebook', 'Блокнот', '笔记本', 'ノート', 'Cuaderno', 'Carnet', 'Notizbuch', 'Caderno'],
  ['file-text', 'Документ', '文档', '文書', 'Documento', 'Document', 'Dokument', 'Documento'],
  ['chart-no-axes-combined', 'График', '图表', 'グラフ', 'Gráfico', 'Graphique', 'Diagramm', 'Gráfico'],
  ['wallet', 'Кошелёк', '钱包', '財布', 'Cartera', 'Portefeuille', 'Geldbörse', 'Carteira', 'финансы 财务 財務 finanzas finances Finanzen finanças'],
  ['calendar', 'Календарь', '日历', 'カレンダー', 'Calendario', 'Calendrier', 'Kalender', 'Calendário'],
  ['mail', 'Почта', '邮件', 'メール', 'Correo', 'Enveloppe', 'Briefumschlag', 'E-mail'],
  ['globe', 'Глобус', '地球仪', '地球儀', 'Globo terráqueo', 'Globe terrestre', 'Globus', 'Globo', 'интернет 互联网 インターネット internet'],
  ['layers', 'Слои', '图层', 'レイヤー', 'Capas', 'Calques', 'Ebenen', 'Camadas'],
  ['package', 'Пакет', '包裹', '小包', 'Paquete', 'Colis', 'Paket', 'Pacote'],
  ['box', 'Коробка', '盒子', '箱', 'Caja', 'Boîte', 'Würfel', 'Caixa'],
  ['palette', 'Палитра', '调色板', 'パレット', 'Paleta', 'Palette', 'Farbpalette', 'Paleta'],
  ['image', 'Пейзаж', '风景画', '風景画', 'Paisaje', 'Paysage', 'Landschaft', 'Paisagem', 'изображение 图片 画像 imagen Bild imagem'],
  ['music', 'Музыка', '音乐', '音符', 'Música', 'Musique', 'Musik', 'Música'],
  ['video', 'Видео', '视频', 'ビデオカメラ', 'Video', 'Vidéo', 'Videokamera', 'Vídeo'],
  ['coffee', 'Кофе', '咖啡', 'コーヒー', 'Café', 'Café', 'Kaffee', 'Café'],
  ['star', 'Звезда', '星星', '星', 'Estrella', 'Étoile', 'Stern', 'Estrela'],
];

// All generated files belong to root. Dev packaging supplies an isolated source snapshot.
export async function buildClient({ root = projectRoot, moduleId = 'dsh-tinker' } = {}) {
  root = path.resolve(root);
  await writeDetailDocument(root);
  const lucideRoot = path.join(projectRoot, 'node_modules/lucide-static');
  const rows = await Promise.all(icons.map(async ([id, ru, zh, ja, es, fr, de, pt, keywords]) => {
    const raw = await readFile(path.join(lucideRoot, 'icons', id + '.svg'), 'utf8');
    const svg = raw.replace(/<\?xml[^>]*>/g, '').replace(/<!--[^]*?-->/g, '').trim();
    return { id, ru, zh, ja, es, fr, de, pt, en: id.replaceAll('-', ' '), keywords, svg };
  }));
  await mkdir(path.join(root, 'src'), { recursive: true });
  await mkdir(path.join(root, 'dist'), { recursive: true });
  await writeFile(path.join(root, 'src/workspace-icons.json'), JSON.stringify(rows));
  const notice = (await readFile(path.join(root, 'THIRD_PARTY_NOTICES.md'), 'utf8')).replace(/\r\n/g, '\n');
  const split = notice.split('\n### Lucide license\n')[0];
  await writeFile(path.join(root, 'THIRD_PARTY_NOTICES.md'), split + '\n### Lucide license\n\n```text\n' + await readFile(path.join(lucideRoot, 'LICENSE'), 'utf8') + '\n```\n');
  await build({ absWorkingDir: root, entryPoints: ['src/client.jsx'], outfile: 'client.js', bundle: true, platform: 'browser', format: 'cjs', target: ['chrome120','safari17'], external: ['react', 'react-dom', '@deepseek-ai/dsh-client-ui-primitives'], minify: false,
    nodePaths: [path.join(projectRoot, 'node_modules')],
    banner: { js: '/* Generated by npm run build. Edit src/, not this file. */\nwindow.__ModuleLoader__.load({ id: ' + JSON.stringify(moduleId) + ', factory(require) {\nconst module = { exports: {} };' },
    footer: { js: '\nreturn module.exports;\n} });' } });
  return { icons: icons.length, esbuild: esbuildVersion };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const result = await buildClient();
  console.log('Built client.js with ' + result.icons + ' icons; React and native Modal/Button are supplied by DSH.');
}
