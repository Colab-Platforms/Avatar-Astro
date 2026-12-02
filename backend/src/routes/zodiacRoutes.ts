import { Router, type Request, type Response } from "express";

const router = Router();

router.get("/api/zodiac/signs", (_req: Request, res: Response) => {
  const signs = [
    {
      name: "Aries",
      symbol: "♈",
      dates: "Mar 21 - Apr 19",
      element: "Fire",
      ruling_planet: "Mars",
    },
    {
      name: "Taurus",
      symbol: "♉",
      dates: "Apr 20 - May 20",
      element: "Earth",
      ruling_planet: "Venus",
    },
    {
      name: "Gemini",
      symbol: "♊",
      dates: "May 21 - Jun 20",
      element: "Air",
      ruling_planet: "Mercury",
    },
    {
      name: "Cancer",
      symbol: "♋",
      dates: "Jun 21 - Jul 22",
      element: "Water",
      ruling_planet: "Moon",
    },
    {
      name: "Leo",
      symbol: "♌",
      dates: "Jul 23 - Aug 22",
      element: "Fire",
      ruling_planet: "Sun",
    },
    {
      name: "Virgo",
      symbol: "♍",
      dates: "Aug 23 - Sep 22",
      element: "Earth",
      ruling_planet: "Mercury",
    },
    {
      name: "Libra",
      symbol: "♎",
      dates: "Sep 23 - Oct 22",
      element: "Air",
      ruling_planet: "Venus",
    },
    {
      name: "Scorpio",
      symbol: "♏",
      dates: "Oct 23 - Nov 21",
      element: "Water",
      ruling_planet: "Pluto",
    },
    {
      name: "Sagittarius",
      symbol: "♐",
      dates: "Nov 22 - Dec 21",
      element: "Fire",
      ruling_planet: "Jupiter",
    },
    {
      name: "Capricorn",
      symbol: "♑",
      dates: "Dec 22 - Jan 19",
      element: "Earth",
      ruling_planet: "Saturn",
    },
    {
      name: "Aquarius",
      symbol: "♒",
      dates: "Jan 20 - Feb 18",
      element: "Air",
      ruling_planet: "Uranus",
    },
    {
      name: "Pisces",
      symbol: "♓",
      dates: "Feb 19 - Mar 20",
      element: "Water",
      ruling_planet: "Neptune",
    },
  ];
  res.json({ success: true, data: signs });
});

router.get("/api/zodiac/signs/:sign", (req: Request, res: Response) => {
  const { sign } = req.params;
  const signData: Record<string, any> = {
    Aries: {
      name: "Aries",
      symbol: "♈",
      element: "Fire",
      ruling_planet: "Mars",
      dates: "Mar 21 - Apr 19",
    },
    Taurus: {
      name: "Taurus",
      symbol: "♉",
      element: "Earth",
      ruling_planet: "Venus",
      dates: "Apr 20 - May 20",
    },
    Gemini: {
      name: "Gemini",
      symbol: "♊",
      element: "Air",
      ruling_planet: "Mercury",
      dates: "May 21 - Jun 20",
    },
    Cancer: {
      name: "Cancer",
      symbol: "♋",
      element: "Water",
      ruling_planet: "Moon",
      dates: "Jun 21 - Jul 22",
    },
    Leo: {
      name: "Leo",
      symbol: "♌",
      element: "Fire",
      ruling_planet: "Sun",
      dates: "Jul 23 - Aug 22",
    },
    Virgo: {
      name: "Virgo",
      symbol: "♍",
      element: "Earth",
      ruling_planet: "Mercury",
      dates: "Aug 23 - Sep 22",
    },
    Libra: {
      name: "Libra",
      symbol: "♎",
      element: "Air",
      ruling_planet: "Venus",
      dates: "Sep 23 - Oct 22",
    },
    Scorpio: {
      name: "Scorpio",
      symbol: "♏",
      element: "Water",
      ruling_planet: "Pluto",
      dates: "Oct 23 - Nov 21",
    },
    Sagittarius: {
      name: "Sagittarius",
      symbol: "♐",
      element: "Fire",
      ruling_planet: "Jupiter",
      dates: "Nov 22 - Dec 21",
    },
    Capricorn: {
      name: "Capricorn",
      symbol: "♑",
      element: "Earth",
      ruling_planet: "Saturn",
      dates: "Dec 22 - Jan 19",
    },
    Aquarius: {
      name: "Aquarius",
      symbol: "♒",
      element: "Air",
      ruling_planet: "Uranus",
      dates: "Jan 20 - Feb 18",
    },
    Pisces: {
      name: "Pisces",
      symbol: "♓",
      element: "Water",
      ruling_planet: "Neptune",
      dates: "Feb 19 - Mar 20",
    },
  };
  res.json({ success: true, data: signData[sign] || signData["Aries"] });
});

export default router;
