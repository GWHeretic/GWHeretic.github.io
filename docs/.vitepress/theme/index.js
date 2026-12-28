import DefaultTheme from 'vitepress/theme'
import './custom.css'
import StickyAudioPlayer from '../components/StickyAudioPlayer.vue'
import BuyBook from '../components/BuyBook.vue'
import NotifyForm from '../components/NotifyForm.vue'

export default {
  extends: DefaultTheme,
  enhanceApp({ app }) {
    app.component('StickyAudioPlayer', StickyAudioPlayer);
    app.component('BuyBook', BuyBook);
    app.component('NotifyForm', NotifyForm);
  }
}
