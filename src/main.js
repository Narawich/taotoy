import './styles.css';
// จุดเริ่มแอป: เรียก init() ของแต่ละโมดูลตามลำดับเดิมของโค้ด
import { init as init0 } from './data.js';
import { init as init1 } from '@store';
import { init as init2 } from './core.js';
import { init as init3 } from './ui/sheets.js';
import { init as init4 } from './rail/network.js';
import { init as init5 } from './rail/dock.js';
import { init as init6 } from './station.js';
import { init as init7 } from './reviews/form.js';
import { init as init8 } from './reviews/wall.js';
import { init as init9 } from './reviews/shops.js';
import { init as init10 } from './settings.js';
import { init as init11 } from './clip/story.js';
import { init as init12 } from './clip/map.js';
import { init as init13 } from './clip/export.js';
import { init as init14 } from './account.js';
import { init as init15 } from './trip.js';
import { init as init16 } from './area/map.js';
import { init as init17 } from './area/pin.js';
import { init as init18 } from './shop.js';
import { init as init19 } from './admin.js';
import { init as init20 } from './auth.js';
import { init as init21 } from './boot.js';
import { init as init22 } from './thai/map.js';
import { init as init23 } from './thai/feed.js';
import { init as init24 } from './thai/editor.js';
import { init as init25 } from './thai/misui.js';
import { init as init26 } from './thai/passport.js';
import { init as init27 } from './hub.js';

init0(); // data
init1(); // store
init2(); // core
init3(); // ui/sheets
init4(); // rail/network
init5(); // rail/dock
init6(); // station
init7(); // reviews/form
init8(); // reviews/wall
init9(); // reviews/shops
init10(); // settings
init11(); // clip/story
init12(); // clip/map
init13(); // clip/export
init14(); // account
init15(); // trip
init16(); // area/map
init17(); // area/pin
init18(); // shop
init19(); // admin
init20(); // auth
init21(); // boot
init22(); // thai/map
init23(); // thai/feed
init24(); // thai/editor
init25(); // thai/misui
init26(); // thai/passport
init27(); // hub (เลือกหน้าแรกตาม URL)
