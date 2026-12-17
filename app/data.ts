export type Listing = {slug:string;name:string;area:string;age:number;description:string;initials:string;tags:string[];images?:string[];featured?:boolean};
export const listings: Listing[] = [
{slug:"ornek-profil-1",name:"Örnek Profil 1",area:"Lara",age:25,description:"Profil sahibinin kendi onayladığı tanıtım metni.",initials:"ÖP",tags:["Lara","Merkez"],images:[],featured:true},
{slug:"ornek-profil-2",name:"Örnek Profil 2",area:"Konyaaltı",age:27,description:"Profil sahibinin kendi onayladığı tanıtım metni.",initials:"ÖP",tags:["Konyaaltı"],images:[]},
{slug:"ornek-profil-3",name:"Örnek Profil 3",area:"Muratpaşa",age:24,description:"Profil sahibinin kendi onayladığı tanıtım metni.",initials:"ÖP",tags:["Muratpaşa"],images:[]},
{slug:"ornek-profil-4",name:"Örnek Profil 4",area:"Kepez",age:26,description:"Profil sahibinin kendi onayladığı tanıtım metni.",initials:"ÖP",tags:["Kepez"],images:[]}
];
