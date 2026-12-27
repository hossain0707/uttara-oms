export type Environment={sunrise?:number;sunset?:number;code?:number;wind?:number;observed?:number};
export function environmentPhase(now:number,weather:Environment={},hour=new Date(now).getHours()){
 if(weather.sunrise&&weather.sunset){if(Math.abs(now-weather.sunrise)<45*60000)return 'sunrise';if(Math.abs(now-weather.sunset)<45*60000)return 'sunset';return now>weather.sunrise&&now<weather.sunset?'day':'night';}
 return hour<6||hour>=19?'night':hour<7?'sunrise':hour>=17?'sunset':'day';
}
export function weatherEffect(code=0,wind=0){return code>=71&&code<=77||code===85||code===86?'snow':code>=51?'rain':wind>=25?'wind':code>=2?'clouds':'clear';}
