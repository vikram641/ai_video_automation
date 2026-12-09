export type Mood = 'day'|'night'|'space'|'studio'|'alarm'|'sunset'|'storm';
export const lighting = (mood: Mood, t: number) => {
  const presets: Record<Mood, {key:string; fill:string; rim:string; sky:string; ground:string; power:number}> = {
    day:{key:'#fff1d9',fill:'#c5e4ff',rim:'#ffffff',sky:'#b9ddff',ground:'#756c59',power:2.5},
    night:{key:'#c5d5ff',fill:'#8299df',rim:'#789aff',sky:'#354674',ground:'#151a2b',power:1.8},
    space:{key:'#fff3df',fill:'#9bbcff',rim:'#719fff',sky:'#465e91',ground:'#11182d',power:3},
    studio:{key:'#fff4e7',fill:'#d2e4ff',rim:'#a4c8ff',sky:'#b9c6dc',ground:'#525b70',power:2.4},
    alarm:{key:'#ffd4c8',fill:'#c2b5ff',rim:'#ff5544',sky:'#80505a',ground:'#291b25',power:2},
    sunset:{key:'#ffb46f',fill:'#b8c9ff',rim:'#ffd3a0',sky:'#b17c72',ground:'#4e394d',power:2.6},
    storm:{key:'#d2e0f5',fill:'#9aafd0',rim:'#a9c7ff',sky:'#62758f',ground:'#303744',power:1.7},
  };
  return {...presets[mood], rimPower: mood==='alarm' ? 0.8+0.5*(1+Math.sin(t*Math.PI*2)) : 1.25};
};
