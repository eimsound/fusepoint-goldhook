// The heavy half of feast.html. launch.js paints the menu without waiting for it.
import {attach} from '../launch.js'
import {FeastBattle,feastGuide} from '../feast/battle.js'
import {village} from '../shell/village.js'
attach({make:svc=>new FeastBattle(svc),controls:feastGuide,backdrop:village})
