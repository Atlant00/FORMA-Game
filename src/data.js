import orbit from '../art/world0.webp?inline'
import knot from '../art/world1.webp?inline'
import bloom from '../art/world2.webp?inline'
import helix from '../art/world3.webp?inline'

export const worlds=[
  {name:'Orbit', tag:'Ледяное кольцо', sky:orbit, light:'#65eaff',mid:'#408eff',fog:'#99d4ff',deep:'#0c2349',speed:11.6,
   story:'Пройдите между встречными купе по бирюзовой полосе. Прыгайте через оранжевые разрывы даже на форсаже.'},
  {name:'Knot', tag:'Узел пространства',sky:knot,light:'#e4aeff',mid:'#9461ff',fog:'#c99bff',deep:'#2d1754',speed:13,
   story:'Коридоры смещаются в полёте. Следите за полосой, на которой остановится преграда.'},
  {name:'Bloom', tag:'Солнечная буря',sky:bloom,light:'#ffce77',mid:'#fb7143',fog:'#ffb783',deep:'#481932',speed:14.2,
   story:'Перепрыгивайте энергетические барьеры и сохраняйте форсаж для плотных участков.'},
  {name:'Helix', tag:'За горизонтом',sky:helix,light:'#6dffdb',mid:'#0ab2bc',fog:'#89faff',deep:'#08334a',speed:15.4,
   story:'Страж отмечает опасные полосы красным. Смените курс до вспышки и доберитесь до портала.'}
]
export const modes=[
  {name:'Путь',desc:'Придите первым. За победу — звезда, ещё по одной за гонку без урона и выполнение цели по кристаллам.'},
  {name:'Бесконечность',desc:'Один полёт через сменяющие друг друга миры. Дальше — быстрее.'},
  {name:'Дзен',desc:'Спокойный полёт без урона и ограничений. Собирайте кристаллы в своём ритме.'}
]
export const num=n=>String(n).padStart(2,'0')
