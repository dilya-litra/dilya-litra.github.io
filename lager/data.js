/* =========================================================
   Лагерь dilya.litra: настройки и список уроков (3 темы)
   ========================================================= */
const CONFIG = {
  currentWeek: 1,
  api: '',
  bot: 'dilya_litra_bot',
  // лагерь не отправляет прогресс в панель кураторов курса
  panel: '',
  chat: '',
  streams: {}
};

const SCHEDULE = [[[1,"Н.В. Гоголь «Шинель»"],[2,"Н.В. Гоголь «Мёртвые души»"],[3,"И.С. Тургенев «Муму»"]]];

const READY = {"1/1":"shinel","1/2":"dushi","1/3":"mumu"};

const LESSONS = [
  {"id":"shinel","num":1,"title":"Шинель","author":"Н. В. Гоголь","sub":"петербургская повесть","tape":"tape-stripe","video":"https://youtu.be/AHn3zf8GNHs","qn":20,"max":29},
  {"id":"dushi","num":2,"title":"Мёртвые души","author":"Н. В. Гоголь","sub":"поэма (том первый)","tape":"tape-burg","video":"https://youtu.be/HD-MS2ItZMw","qn":20,"max":29},
  {"id":"mumu","num":3,"title":"Муму","author":"И. С. Тургенев","sub":"рассказ","tape":"tape-dots","video":"https://youtu.be/EMjFRE0MvVY","qn":20,"max":29}
];

