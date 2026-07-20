export type MobileTrainer = { id:string; profileId?:string; name:string; headline:string; rating:number; pricePaise:number; tags:string[]; next:string; color:string; initials:string };
export const trainers: MobileTrainer[] = [
  { id:'aisha-khan', name:'Aisha Khan', headline:'Strength & sustainable habits', rating:4.9, pricePaise:149900, tags:['Strength','Mobility'], next:'Today · 6:30 PM', color:'#7257FF', initials:'AK' },
  { id:'arjun-mehta', name:'Arjun Mehta', headline:'Bodyweight training that travels', rating:4.8, pricePaise:119900, tags:['Calisthenics','Fat loss'], next:'Tomorrow · 7:00 AM', color:'#FF7A3D', initials:'AM' },
  { id:'meera-nair', name:'Meera Nair', headline:'Beginner-friendly yoga & conditioning', rating:5, pricePaise:129900, tags:['Yoga','Conditioning'], next:'Tomorrow · 5:30 PM', color:'#44C9A7', initials:'MN' },
];
export function rupees(paise:number){ if(!Number.isInteger(paise)) throw new Error('Money must be integer paise'); return `₹${Math.trunc(paise/100).toLocaleString('en-IN')}`; }
