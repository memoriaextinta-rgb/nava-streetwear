// Datos iniciales de la app (los primeros locales y zonas). Desde el panel se reemplazan por lo guardado.
export const SEMILLA = {
 "ajustes": {
  "nombre": "Seven",
  "ciudad": "Curuzú Cuatiá",
  "whatsapp": "5493795315189",
  "cupo": 25,
  "zonas": [
   {
    "id": "centro",
    "nombre": "Centro",
    "envio": 1500
   },
   {
    "id": "cerca",
    "nombre": "Barrios cercanos",
    "envio": 2000
   },
   {
    "id": "lejos",
    "nombre": "Barrios alejados",
    "envio": 2500
   }
  ]
 },
 "locales": [
  {
   "slug": "el-rebajon",
   "nombre": "El Rebajón",
   "tipo": "Hamburguesería",
   "descripcion": "Best burger in town. Hamburguesas en pan de papa, papas y para picar.",
   "logo": "/img/logo-rebajon.png",
   "color": "#f5a90a",
   "whatsapp": "5493774630821",
   "instagram": "elrebajon.cc",
   "direccion": "Sarmiento y Don Bosco",
   "horario": {
    "dias": [],
    "abre": "20:30",
    "cierra": "23:30"
   },
   "categorias": [
    {
     "id": "promos",
     "nombre": "Promos",
     "items": [
      {
       "id": "rb1",
       "nombre": "Promo Bajón",
       "detalle": "2 Burger Bajón + 2 papas + 2 bebidas línea Pepsi",
       "precio": 26000,
       "foto": "/img/rb-promo.jpg",
       "ref": true
      }
     ]
    },
    {
     "id": "burgers",
     "nombre": "Hamburguesas",
     "items": [
      {
       "id": "rb2",
       "nombre": "Rocky x4",
       "detalle": "Cuádruple. Pan de papa de elaboración propia.",
       "precio": 18500,
       "foto": "/img/rb-rocky4.jpg",
       "ref": true
      },
      {
       "id": "rb3",
       "nombre": "Classic Burger",
       "detalle": "Pan de papa de elaboración propia.",
       "precio": 13500,
       "foto": "/img/rb-classic.jpg",
       "ref": true
      },
      {
       "id": "rb4",
       "nombre": "Rocky Burger",
       "detalle": "Pan de papa de elaboración propia.",
       "precio": 13500,
       "foto": "/img/rb-rocky.jpg",
       "ref": true
      },
      {
       "id": "rb5",
       "nombre": "Burger Mexicana",
       "detalle": "Pan de papa de elaboración propia.",
       "precio": 13500,
       "foto": "/img/rb-mexicana.jpg",
       "ref": true
      },
      {
       "id": "rb6",
       "nombre": "Crispy Burger",
       "detalle": "Pan de papa de elaboración propia.",
       "precio": 13500,
       "foto": "/img/rb-crispy.jpg",
       "ref": true
      },
      {
       "id": "rb7",
       "nombre": "Big Bajón",
       "detalle": "Pan de papa de elaboración propia.",
       "precio": 13000,
       "foto": "/img/rb-big.jpg",
       "ref": true
      },
      {
       "id": "rb8",
       "nombre": "Burger Bajón",
       "detalle": "Pan de papa de elaboración propia.",
       "precio": 12500,
       "foto": "/img/rb-bajon.jpg",
       "ref": true
      },
      {
       "id": "rb9",
       "nombre": "American Burger",
       "detalle": "Pan de papa de elaboración propia.",
       "precio": 12500,
       "foto": "/img/rb-american.jpg",
       "ref": true
      },
      {
       "id": "rb10",
       "nombre": "Cabala Burger",
       "detalle": "Pan de papa de elaboración propia.",
       "precio": 12000,
       "foto": "/img/rb-cabala.jpg",
       "ref": true
      },
      {
       "id": "rb11",
       "nombre": "Cheese Burger",
       "detalle": "Pan de papa de elaboración propia.",
       "precio": 11000,
       "foto": "/img/rb-cheese.jpg",
       "ref": true
      }
     ]
    },
    {
     "id": "papas",
     "nombre": "Papas",
     "items": [
      {
       "id": "rb12",
       "nombre": "Papas Bajón",
       "detalle": "Papas fritas McCain con cheddar y toppings",
       "precio": 10500,
       "foto": "/img/rb-papasch.jpg",
       "ref": true,
       "opciones": [
        {
         "n": "Porción",
         "p": 10500
        },
        {
         "n": "Box grande",
         "p": 20000
        }
       ]
      },
      {
       "id": "rb13",
       "nombre": "Papas con cheddar",
       "detalle": "Papas fritas McCain con cheddar",
       "precio": 9000,
       "foto": "/img/rb-papasch.jpg",
       "ref": true,
       "opciones": [
        {
         "n": "Porción",
         "p": 9000
        },
        {
         "n": "Box grande",
         "p": 17000
        }
       ]
      },
      {
       "id": "rb14",
       "nombre": "Papas fritas",
       "detalle": "Papas fritas McCain",
       "precio": 8000,
       "foto": "/img/rb-papas.jpg",
       "ref": true,
       "opciones": [
        {
         "n": "Porción",
         "p": 8000
        },
        {
         "n": "Box grande",
         "p": 15000
        }
       ]
      }
     ]
    },
    {
     "id": "picar",
     "nombre": "Para picar",
     "items": [
      {
       "id": "rb15",
       "nombre": "Aros de cebolla",
       "detalle": "15 unidades + 2 aderezos a elección",
       "precio": 10000,
       "emoji": "🧅",
       "nota": "¿Qué aderezos?"
      },
      {
       "id": "rb16",
       "nombre": "Bastones de muzzarella",
       "detalle": "10 unidades + 2 aderezos a elección",
       "precio": 10000,
       "foto": "/img/rb-bastones.jpg",
       "ref": true,
       "nota": "¿Qué aderezos?"
      },
      {
       "id": "rb17",
       "nombre": "Nuggets de pollo",
       "detalle": "10 unidades + 2 aderezos a elección",
       "precio": 10000,
       "foto": "/img/rb-nuggets.jpg",
       "ref": true,
       "nota": "¿Qué aderezos?"
      }
     ]
    },
    {
     "id": "extras",
     "nombre": "Extras",
     "items": [
      {
       "id": "rb18",
       "nombre": "Medallón de carne + cheddar",
       "detalle": "Extra para tu burger",
       "precio": 3000,
       "emoji": "🥩"
      },
      {
       "id": "rb19",
       "nombre": "Bacon",
       "detalle": "Extra para tu burger",
       "precio": 1500,
       "emoji": "🥓"
      },
      {
       "id": "rb20",
       "nombre": "Cheddar",
       "detalle": "Extra para tu burger",
       "precio": 1500,
       "emoji": "🧀"
      },
      {
       "id": "rb21",
       "nombre": "Huevo",
       "detalle": "Extra para tu burger",
       "precio": 1000,
       "emoji": "🍳"
      },
      {
       "id": "rb22",
       "nombre": "Guarnición de papas fritas",
       "detalle": "",
       "precio": 3000,
       "emoji": "🍟"
      }
     ]
    },
    {
     "id": "bebidas",
     "nombre": "Bebidas",
     "items": [
      {
       "id": "rb23",
       "nombre": "Pepsi / Mirinda / Seven Up",
       "detalle": "",
       "precio": 2500,
       "foto": "/img/rb-pepsi.jpg",
       "ref": true,
       "opciones": [
        {
         "n": "Pepsi",
         "p": 2500
        },
        {
         "n": "Mirinda",
         "p": 2500
        },
        {
         "n": "Seven Up",
         "p": 2500
        }
       ]
      },
      {
       "id": "rb24",
       "nombre": "Coca-Cola / Sprite",
       "detalle": "",
       "precio": 3000,
       "foto": "/img/rb-coca.jpg",
       "ref": true,
       "opciones": [
        {
         "n": "Coca-Cola",
         "p": 3000
        },
        {
         "n": "Sprite",
         "p": 3000
        }
       ]
      },
      {
       "id": "rb25",
       "nombre": "Agua saborizada Aquarius",
       "detalle": "",
       "precio": 2500,
       "emoji": "🧃",
       "opciones": [
        {
         "n": "Pera",
         "p": 2500
        },
        {
         "n": "Manzana",
         "p": 2500
        }
       ]
      }
     ]
    }
   ]
  },
  {
   "slug": "don-guillermo",
   "nombre": "Don Guillermo",
   "tipo": "Casa de comidas",
   "descripcion": "Comidas caseras: minutas, milanesas, pastas, empanadas, tartas y pizzas.",
   "logo": "/img/logo-donguillermo.png",
   "color": "#4f474e",
   "whatsapp": "",
   "direccion": "",
   "horario": null,
   "categorias": [
    {
     "id": "platos",
     "nombre": "Platos del día",
     "items": [
      {
       "id": "dg1",
       "nombre": "Pastas con salsa",
       "detalle": "",
       "precio": 0,
       "emoji": "🍝",
       "opciones": [
        {
         "n": "Tallarines",
         "p": 0
        },
        {
         "n": "Ñoquis",
         "p": 0
        },
        {
         "n": "Ravioles",
         "p": 0
        },
        {
         "n": "Canelones de verdura",
         "p": 0
        }
       ]
      },
      {
       "id": "dg2",
       "nombre": "Pastas con estofado",
       "detalle": "De carne o pollo",
       "precio": 0,
       "emoji": "🍝",
       "opciones": [
        {
         "n": "Tallarines",
         "p": 0
        },
        {
         "n": "Ñoquis",
         "p": 0
        },
        {
         "n": "Ravioles",
         "p": 0
        },
        {
         "n": "Canelones de verdura",
         "p": 0
        }
       ],
       "nota": "¿Estofado de carne o de pollo?"
      },
      {
       "id": "dg3",
       "nombre": "Albóndigas con guarnición",
       "detalle": "",
       "precio": 0,
       "emoji": "🍲"
      },
      {
       "id": "dg4",
       "nombre": "Locro",
       "detalle": "",
       "precio": 0,
       "emoji": "🍲"
      },
      {
       "id": "dg5",
       "nombre": "Buseca",
       "detalle": "",
       "precio": 0,
       "emoji": "🍲"
      },
      {
       "id": "dg6",
       "nombre": "Cazuela de mondongo con arroz",
       "detalle": "",
       "precio": 0,
       "emoji": "🍲"
      },
      {
       "id": "dg7",
       "nombre": "Feijoada",
       "detalle": "",
       "precio": 0,
       "emoji": "🍲"
      },
      {
       "id": "dg8",
       "nombre": "Estofado por kilo",
       "detalle": "",
       "precio": 0,
       "emoji": "🍲",
       "opciones": [
        {
         "n": "De carne",
         "p": 0
        },
        {
         "n": "De pollo",
         "p": 0
        }
       ]
      }
     ]
    },
    {
     "id": "milanesas",
     "nombre": "Milanesas",
     "items": [
      {
       "id": "dg9",
       "nombre": "Milanesa",
       "detalle": "De carne, pollo o cerdo. Completa: con 2 huevos y guarnición. Gratinada: con queso tostado encima. Guarnición: puré de papas, de calabaza o mixto, papas fritas, papas al horno o ensalada",
       "precio": 0,
       "emoji": "🥩",
       "opciones": [
        {
         "n": "Sola",
         "p": 0
        },
        {
         "n": "Con guarnición",
         "p": 0
        },
        {
         "n": "Completa",
         "p": 0
        },
        {
         "n": "Gratinada",
         "p": 0
        },
        {
         "n": "Gratinada con guarnición",
         "p": 0
        }
       ],
       "nota": "¿De carne, pollo o cerdo? ¿Qué guarnición?"
      },
      {
       "id": "dg10",
       "nombre": "Milanesa Don Guillermo",
       "detalle": "Salsa golf, jamón, queso, cebolla rehogada, huevo frito y papas fritas",
       "precio": 0,
       "emoji": "🥩",
       "nota": "¿De carne, pollo o cerdo?"
      },
      {
       "id": "dg11",
       "nombre": "Milanesa napolitana",
       "detalle": "Con salsa de tomate, jamón y queso. Guarnición: puré de papas, de calabaza o mixto, papas fritas, papas al horno o ensalada",
       "precio": 0,
       "emoji": "🥩",
       "opciones": [
        {
         "n": "Sola",
         "p": 0
        },
        {
         "n": "Con guarnición",
         "p": 0
        }
       ],
       "nota": "¿De carne, pollo o cerdo? ¿Qué guarnición?"
      }
     ]
    },
    {
     "id": "sandwiches",
     "nombre": "Sándwiches y hamburguesas",
     "items": [
      {
       "id": "dg12",
       "nombre": "Sándwiches de miga",
       "detalle": "",
       "precio": 0,
       "emoji": "🥪",
       "opciones": [
        {
         "n": "Simples",
         "p": 0
        },
        {
         "n": "Triples",
         "p": 0
        }
       ]
      },
      {
       "id": "dg13",
       "nombre": "Carlitos",
       "detalle": "",
       "precio": 0,
       "emoji": "🥪",
       "opciones": [
        {
         "n": "Común",
         "p": 0
        },
        {
         "n": "Triple",
         "p": 0
        }
       ]
      },
      {
       "id": "dg14",
       "nombre": "Sándwich de milanesa",
       "detalle": "De carne o pollo",
       "precio": 0,
       "emoji": "🥪",
       "opciones": [
        {
         "n": "Común",
         "p": 0
        },
        {
         "n": "Especial",
         "p": 0
        }
       ],
       "nota": "¿De carne o de pollo?"
      },
      {
       "id": "dg15",
       "nombre": "Sándwich de arrollado",
       "detalle": "",
       "precio": 0,
       "emoji": "🥪",
       "opciones": [
        {
         "n": "De pollo",
         "p": 0
        },
        {
         "n": "De carne",
         "p": 0
        }
       ]
      },
      {
       "id": "dg16",
       "nombre": "Sándwich de lomito",
       "detalle": "",
       "precio": 0,
       "emoji": "🥪"
      },
      {
       "id": "dg17",
       "nombre": "Hamburguesa",
       "detalle": "Común: con lechuga y tomate",
       "precio": 0,
       "emoji": "🍔",
       "opciones": [
        {
         "n": "Común",
         "p": 0
        },
        {
         "n": "Especial",
         "p": 0
        },
        {
         "n": "Especial con papas fritas",
         "p": 0
        }
       ]
      },
      {
       "id": "dg18",
       "nombre": "Hamburguesa Don Guillermo",
       "detalle": "Con papas fritas",
       "precio": 0,
       "emoji": "🍔"
      },
      {
       "id": "dg19",
       "nombre": "Hamburguesa gratinada",
       "detalle": "Con papas fritas",
       "precio": 0,
       "emoji": "🍔"
      },
      {
       "id": "dg20",
       "nombre": "Hamburpizza",
       "detalle": "",
       "precio": 0,
       "emoji": "🍔"
      }
     ]
    },
    {
     "id": "pizzas",
     "nombre": "Pizzas",
     "items": [
      {
       "id": "dg21",
       "nombre": "Pizza",
       "detalle": "Especial: jamón, queso, tomate, huevos picados, aceitunas. Capresse: queso, tomate y albahaca. Tropical: jamón, queso y ananá",
       "precio": 0,
       "foto": "/img/dg-pizza.jpg",
       "ref": true,
       "opciones": [
        {
         "n": "Muzzarella",
         "p": 0
        },
        {
         "n": "Fugazzetta",
         "p": 0
        },
        {
         "n": "Roquefort",
         "p": 0
        },
        {
         "n": "Especial",
         "p": 0
        },
        {
         "n": "Capresse",
         "p": 0
        },
        {
         "n": "Calabresa",
         "p": 0
        },
        {
         "n": "Palmitos",
         "p": 0
        },
        {
         "n": "Tropical",
         "p": 0
        }
       ]
      }
     ]
    },
    {
     "id": "empanadas",
     "nombre": "Empanadas y tartas",
     "items": [
      {
       "id": "dg22",
       "nombre": "Empanadas",
       "detalle": "Fritas o al horno",
       "precio": 0,
       "foto": "/img/dg-empanadas.jpg",
       "ref": true,
       "opciones": [
        {
         "n": "Carne",
         "p": 0
        },
        {
         "n": "Pollo",
         "p": 0
        },
        {
         "n": "Jamón y queso",
         "p": 0
        },
        {
         "n": "Cebolla y queso",
         "p": 0
        },
        {
         "n": "Verdura",
         "p": 0
        },
        {
         "n": "Napolitana",
         "p": 0
        },
        {
         "n": "Humita",
         "p": 0
        },
        {
         "n": "Atún",
         "p": 0
        }
       ],
       "nota": "¿Fritas o al horno?"
      },
      {
       "id": "dg23",
       "nombre": "Canastitas capresse",
       "detalle": "Queso, tomate y albahaca",
       "precio": 0,
       "emoji": "🥟"
      },
      {
       "id": "dg24",
       "nombre": "Tarta",
       "detalle": "Entera o media",
       "precio": 0,
       "emoji": "🥧",
       "opciones": [
        {
         "n": "Pollo",
         "p": 0
        },
        {
         "n": "Jamón y queso",
         "p": 0
        },
        {
         "n": "Cebolla y queso",
         "p": 0
        },
        {
         "n": "Verdura",
         "p": 0
        },
        {
         "n": "Zapallito",
         "p": 0
        },
        {
         "n": "Napolitana",
         "p": 0
        },
        {
         "n": "Humita",
         "p": 0
        },
        {
         "n": "Atún",
         "p": 0
        }
       ],
       "nota": "¿Entera o media?"
      }
     ]
    },
    {
     "id": "tortillas",
     "nombre": "Tortillas y omelettes",
     "items": [
      {
       "id": "dg25",
       "nombre": "Omelette de jamón y queso",
       "detalle": "",
       "precio": 0,
       "emoji": "🍳"
      },
      {
       "id": "dg26",
       "nombre": "Tortilla de papas o verduras",
       "detalle": "",
       "precio": 0,
       "emoji": "🍳",
       "opciones": [
        {
         "n": "De papas",
         "p": 0
        },
        {
         "n": "De verduras",
         "p": 0
        }
       ]
      },
      {
       "id": "dg27",
       "nombre": "Tortilla completa",
       "detalle": "Rellena con jamón y queso, o solo queso",
       "precio": 0,
       "emoji": "🍳"
      }
     ]
    },
    {
     "id": "guarniciones",
     "nombre": "Guarniciones y extras",
     "items": [
      {
       "id": "dg28",
       "nombre": "Papas fritas",
       "detalle": "",
       "precio": 0,
       "foto": "/img/dg-papas.jpg",
       "ref": true,
       "opciones": [
        {
         "n": "Comunes",
         "p": 0
        },
        {
         "n": "Gratinadas",
         "p": 0
        }
       ]
      },
      {
       "id": "dg29",
       "nombre": "Puré de papas",
       "detalle": "",
       "precio": 0,
       "emoji": "🥔"
      },
      {
       "id": "dg30",
       "nombre": "Ensalada",
       "detalle": "Rusa: papa, zanahoria, arvejas y mayonesa. Mixta: 2 ingredientes. Completa: lechuga, tomate, zanahoria, cebolla y huevo duro",
       "precio": 0,
       "emoji": "🥗",
       "opciones": [
        {
         "n": "Rusa",
         "p": 0
        },
        {
         "n": "Mixta",
         "p": 0
        },
        {
         "n": "Completa",
         "p": 0
        }
       ]
      },
      {
       "id": "dg31",
       "nombre": "Huevo frito",
       "detalle": "",
       "precio": 0,
       "emoji": "🍳"
      },
      {
       "id": "dg32",
       "nombre": "Pan",
       "detalle": "",
       "precio": 0,
       "emoji": "🥖"
      }
     ]
    },
    {
     "id": "postres",
     "nombre": "Postres",
     "items": [
      {
       "id": "dg33",
       "nombre": "Ensalada de frutas",
       "detalle": "",
       "precio": 0,
       "emoji": "🍓"
      },
      {
       "id": "dg34",
       "nombre": "Budín de pan",
       "detalle": "",
       "precio": 0,
       "emoji": "🍮"
      },
      {
       "id": "dg35",
       "nombre": "Flan",
       "detalle": "",
       "precio": 0,
       "emoji": "🍮"
      },
      {
       "id": "dg36",
       "nombre": "Dulce con queso",
       "detalle": "",
       "precio": 0,
       "emoji": "🧀",
       "opciones": [
        {
         "n": "Membrillo",
         "p": 0
        },
        {
         "n": "Batata",
         "p": 0
        },
        {
         "n": "Mamón",
         "p": 0
        }
       ]
      }
     ]
    },
    {
     "id": "bebidas",
     "nombre": "Bebidas sin alcohol",
     "items": [
      {
       "id": "dg37",
       "nombre": "Gaseosa 500 ml",
       "detalle": "",
       "precio": 0,
       "emoji": "🥤",
       "opciones": [
        {
         "n": "Pepsi",
         "p": 0
        },
        {
         "n": "7up",
         "p": 0
        },
        {
         "n": "Mirinda",
         "p": 0
        },
        {
         "n": "Coca-Cola",
         "p": 0
        },
        {
         "n": "Sprite",
         "p": 0
        },
        {
         "n": "Fanta",
         "p": 0
        }
       ]
      },
      {
       "id": "dg38",
       "nombre": "Gaseosa 1,5 L",
       "detalle": "",
       "precio": 0,
       "emoji": "🥤",
       "opciones": [
        {
         "n": "Pepsi",
         "p": 0
        },
        {
         "n": "7up",
         "p": 0
        },
        {
         "n": "Mirinda",
         "p": 0
        },
        {
         "n": "Pepsi Black",
         "p": 0
        },
        {
         "n": "7up Free",
         "p": 0
        },
        {
         "n": "Paso de los Toros",
         "p": 0
        },
        {
         "n": "H2OH!",
         "p": 0
        },
        {
         "n": "Coca-Cola",
         "p": 0
        },
        {
         "n": "Sprite",
         "p": 0
        },
        {
         "n": "Fanta",
         "p": 0
        }
       ]
      },
      {
       "id": "dg39",
       "nombre": "Coca-Cola vidrio",
       "detalle": "",
       "precio": 0,
       "emoji": "🥤",
       "opciones": [
        {
         "n": "1 L",
         "p": 0
        },
        {
         "n": "1,5 L",
         "p": 0
        }
       ]
      },
      {
       "id": "dg40",
       "nombre": "Sprite / Fanta 2 L retornable",
       "detalle": "",
       "precio": 0,
       "emoji": "🥤",
       "opciones": [
        {
         "n": "Sprite",
         "p": 0
        },
        {
         "n": "Fanta",
         "p": 0
        }
       ]
      },
      {
       "id": "dg41",
       "nombre": "Agua mineral",
       "detalle": "",
       "precio": 0,
       "emoji": "💧",
       "opciones": [
        {
         "n": "500 ml",
         "p": 0
        },
        {
         "n": "1,5 L",
         "p": 0
        }
       ]
      },
      {
       "id": "dg42",
       "nombre": "Agua con gas 500 ml",
       "detalle": "",
       "precio": 0,
       "emoji": "💧"
      },
      {
       "id": "dg43",
       "nombre": "Soda grande",
       "detalle": "",
       "precio": 0,
       "emoji": "💧"
      },
      {
       "id": "dg44",
       "nombre": "Agua saborizada",
       "detalle": "",
       "precio": 0,
       "emoji": "🧃",
       "opciones": [
        {
         "n": "500 ml",
         "p": 0
        },
        {
         "n": "1,5 L",
         "p": 0
        }
       ]
      },
      {
       "id": "dg45",
       "nombre": "Gatorade / Powerade 500 ml",
       "detalle": "",
       "precio": 0,
       "emoji": "🧃"
      }
     ]
    }
   ]
  },
  {
   "slug": "sei-tu",
   "nombre": "Sei Tu",
   "tipo": "Heladería y café",
   "descripcion": "Heladería, cafetería y pastelería.",
   "logo": "/img/logo-seitu.png",
   "color": "#3d9ad8",
   "whatsapp": "5493774410777",
   "instagram": "seitucuruzu",
   "direccion": "Berón de Astrada 775",
   "horario": null,
   "categorias": [
    {
     "id": "helados",
     "nombre": "Helados",
     "items": [
      {
       "id": "st1",
       "nombre": "Helado por peso",
       "detalle": "Elegí el tamaño y contanos los gustos",
       "precio": 0,
       "emoji": "🍨",
       "opciones": [
        {
         "n": "1/4 kg",
         "p": 0
        },
        {
         "n": "1/2 kg",
         "p": 0
        },
        {
         "n": "1 kg",
         "p": 0
        }
       ],
       "nota": "Gustos (hasta 3 en 1/4, 4 en 1/2 y 1 kg)"
      },
      {
       "id": "st2",
       "nombre": "Postres helados",
       "detalle": "Consultá los del día",
       "precio": 0,
       "emoji": "🍰"
      }
     ]
    },
    {
     "id": "cafe",
     "nombre": "Cafetería",
     "items": [
      {
       "id": "st3",
       "nombre": "Café",
       "detalle": "",
       "precio": 0,
       "emoji": "☕"
      },
      {
       "id": "st4",
       "nombre": "Café con leche",
       "detalle": "",
       "precio": 0,
       "emoji": "☕"
      },
      {
       "id": "st5",
       "nombre": "Frappé",
       "detalle": "",
       "precio": 0,
       "emoji": "🥤"
      }
     ]
    },
    {
     "id": "pasteleria",
     "nombre": "Pastelería",
     "items": [
      {
       "id": "st6",
       "nombre": "Tortas y pastelería",
       "detalle": "Consultá lo del día",
       "precio": 0,
       "emoji": "🧁"
      }
     ]
    }
   ]
  },
  {
   "slug": "la-terminal",
   "nombre": "La Terminal de Empanadas",
   "tipo": "Empanadas",
   "descripcion": "¡Probalas que son adictivas! Empanadas, canastitas, sándwiches y tartas.",
   "logo": "/img/logo-terminal.png",
   "color": "#2a2a24",
   "whatsapp": "5493774415103",
   "instagram": "laterminal.empanadas.curuzu",
   "direccion": "Caá Guazú 582",
   "horario": {
    "dias": [
     0,
     2,
     3,
     4,
     5,
     6
    ],
    "abre": "20:00",
    "cierra": "23:30"
   },
   "turnos": [
    {
     "dias": [
      2,
      3,
      4,
      5,
      6
     ],
     "abre": "10:00",
     "cierra": "14:00"
    }
   ],
   "horarioTexto": "Mar. a sáb. 10 a 14 y 20 a 23:30 · Dom. 20 a 23:30",
   "categorias": [
    {
     "id": "empanadas",
     "nombre": "Empanadas",
     "items": [
      {
       "id": "lt1",
       "nombre": "Cebolla y queso",
       "detalle": "",
       "precio": 2600,
       "emoji": "🥟"
      },
      {
       "id": "lt2",
       "nombre": "Capresse",
       "detalle": "",
       "precio": 2600,
       "emoji": "🥟"
      },
      {
       "id": "lt3",
       "nombre": "Verdura",
       "detalle": "",
       "precio": 2600,
       "emoji": "🥟"
      },
      {
       "id": "lt4",
       "nombre": "Criolla",
       "detalle": "",
       "precio": 2600,
       "emoji": "🥟"
      },
      {
       "id": "lt5",
       "nombre": "Carne agridulce",
       "detalle": "",
       "precio": 2600,
       "emoji": "🥟"
      },
      {
       "id": "lt6",
       "nombre": "Pollo",
       "detalle": "",
       "precio": 2600,
       "emoji": "🥟"
      },
      {
       "id": "lt7",
       "nombre": "Carne picante",
       "detalle": "",
       "precio": 2600,
       "emoji": "🥟"
      },
      {
       "id": "lt8",
       "nombre": "Calabresa",
       "detalle": "",
       "precio": 2600,
       "emoji": "🥟"
      },
      {
       "id": "lt9",
       "nombre": "Cheeseburger",
       "detalle": "",
       "precio": 2600,
       "emoji": "🥟"
      },
      {
       "id": "lt10",
       "nombre": "Jamón y queso",
       "detalle": "",
       "precio": 2600,
       "emoji": "🥟"
      },
      {
       "id": "lt11",
       "nombre": "Jamón y roquefort",
       "detalle": "",
       "precio": 2600,
       "emoji": "🥟"
      },
      {
       "id": "lt12",
       "nombre": "Carne cortada a cuchillo",
       "detalle": "",
       "precio": 2600,
       "emoji": "🥟"
      },
      {
       "id": "lt13",
       "nombre": "Vacío y provoleta",
       "detalle": "",
       "precio": 2600,
       "emoji": "🥟"
      },
      {
       "id": "lt14",
       "nombre": "Humita",
       "detalle": "",
       "precio": 2600,
       "emoji": "🥟"
      },
      {
       "id": "lt15",
       "nombre": "Cuatro quesos",
       "detalle": "",
       "precio": 2600,
       "emoji": "🥟"
      },
      {
       "id": "lt16",
       "nombre": "Salteña",
       "detalle": "",
       "precio": 1500,
       "emoji": "🥟"
      },
      {
       "id": "lt17",
       "nombre": "Canastita de jamón crudo, muzza y rúcula",
       "detalle": "",
       "precio": 2900,
       "emoji": "🥟"
      },
      {
       "id": "lt18",
       "nombre": "Canastita de jamón, muzza, palmitos, huevo y salsa golf",
       "detalle": "",
       "precio": 3400,
       "emoji": "🥟"
      }
     ]
    },
    {
     "id": "sandwiches",
     "nombre": "Sándwiches",
     "items": [
      {
       "id": "lts1",
       "nombre": "Sándwich de milanesa",
       "detalle": "Milanesa, jamón, queso y más.",
       "precio": 17000,
       "emoji": "🥪"
      },
      {
       "id": "lts2",
       "nombre": "Sándwich de lomito",
       "detalle": "Lomo, jamón, queso, huevo y más.",
       "precio": 17000,
       "emoji": "🥪"
      },
      {
       "id": "lts3",
       "nombre": "Miga de jamón y queso x6",
       "detalle": "6 unidades.",
       "precio": 12000,
       "emoji": "🥪"
      },
      {
       "id": "lts4",
       "nombre": "Miga de jamón y queso x2",
       "detalle": "2 unidades.",
       "precio": 4000,
       "emoji": "🥪"
      }
     ]
    },
    {
     "id": "tartas",
     "nombre": "Tartas y papas",
     "items": [
      {
       "id": "ltt1",
       "nombre": "Papas fritas",
       "detalle": "Porción de papas fritas.",
       "precio": 8500,
       "emoji": "🍟"
      },
      {
       "id": "ltt2",
       "nombre": "Media tarta de verduras",
       "detalle": "Acelga, espinaca, queso y más.",
       "precio": 9000,
       "emoji": "🥧"
      },
      {
       "id": "ltt3",
       "nombre": "Media tarta de jamón y queso",
       "detalle": "",
       "precio": 10000,
       "emoji": "🥧"
      }
     ]
    },
    {
     "id": "salsas",
     "nombre": "Salsas",
     "items": [
      {
       "id": "ltz1",
       "nombre": "Salsa barbacoa",
       "detalle": "",
       "precio": 1000,
       "emoji": "🥫"
      },
      {
       "id": "ltz2",
       "nombre": "Salsa alioli",
       "detalle": "",
       "precio": 1000,
       "emoji": "🧄"
      },
      {
       "id": "ltz3",
       "nombre": "Salsa yasgua",
       "detalle": "Picante.",
       "precio": 1000,
       "emoji": "🌶️"
      }
     ]
    }
   ]
  },
  {
   "slug": "bohemia",
   "nombre": "Bohemia Cervecería",
   "tipo": "Cervecería",
   "descripcion": "Cervecería artesanal desde 2020. Pizzas, burgers, panchos gourmet y frituras.",
   "logo": "/img/logo-bohemia.png",
   "color": "#8a6512",
   "whatsapp": "5493774437988",
   "instagram": "bohemia.cerveceria",
   "direccion": "Caá Guazú 582",
   "horario": {
    "dias": [],
    "abre": "20:00",
    "cierra": "23:59"
   },
   "horarioTexto": "Todos los días desde las 20:00",
   "categorias": [
    {
     "id": "pizzas",
     "nombre": "Pizzas",
     "items": [
      {
       "id": "bp1",
       "nombre": "Muzza",
       "detalle": "Salsa estilo italiano, muzzarella, orégano y aceitunas verdes.",
       "precio": 0,
       "emoji": "🍕",
       "opciones": [
        {
         "n": "Individual",
         "p": 8000
        },
        {
         "n": "8 porciones",
         "p": 16500
        }
       ]
      },
      {
       "id": "bp2",
       "nombre": "Fugazzeta",
       "detalle": "Salsa estilo italiano, muzzarella, cebolla, orégano y aceitunas.",
       "precio": 0,
       "emoji": "🍕",
       "opciones": [
        {
         "n": "Individual",
         "p": 12000
        },
        {
         "n": "8 porciones",
         "p": 20500
        }
       ]
      },
      {
       "id": "bp3",
       "nombre": "Calabresa",
       "detalle": "Salsa estilo italiano, muzzarella, longaniza, orégano y aceitunas.",
       "precio": 0,
       "emoji": "🍕",
       "opciones": [
        {
         "n": "Individual",
         "p": 13000
        },
        {
         "n": "8 porciones",
         "p": 22000
        }
       ]
      },
      {
       "id": "bp4",
       "nombre": "Napolitana",
       "detalle": "Salsa estilo italiano, muzzarella, rodajas de tomate, cherry, provenzal, orégano y aceitunas.",
       "precio": 0,
       "emoji": "🍕",
       "opciones": [
        {
         "n": "Individual",
         "p": 13000
        },
        {
         "n": "8 porciones",
         "p": 21500
        }
       ]
      },
      {
       "id": "bp5",
       "nombre": "Especial",
       "detalle": "Salsa estilo italiano, muzzarella, jamón cocido, pimiento asado, orégano y aceitunas.",
       "precio": 0,
       "emoji": "🍕",
       "opciones": [
        {
         "n": "Individual",
         "p": 13000
        },
        {
         "n": "8 porciones",
         "p": 21500
        }
       ]
      },
      {
       "id": "bp6",
       "nombre": "Rúcula y crudo",
       "detalle": "Salsa estilo italiano, muzzarella, rúcula, jamón crudo, escamas de queso y aceitunas negras.",
       "precio": 0,
       "emoji": "🍕",
       "opciones": [
        {
         "n": "Individual",
         "p": 13000
        },
        {
         "n": "8 porciones",
         "p": 21500
        }
       ]
      },
      {
       "id": "bp7",
       "nombre": "Roquefort",
       "detalle": "Salsa estilo italiano, muzzarella, queso azul y aceitunas negras.",
       "precio": 0,
       "emoji": "🍕",
       "opciones": [
        {
         "n": "Individual",
         "p": 13000
        },
        {
         "n": "8 porciones",
         "p": 24500
        }
       ]
      },
      {
       "id": "bp8",
       "nombre": "Bohemia ⭐",
       "detalle": "Salsa estilo italiano, albóndigas en BBQ, muzzarella, cheddar y panceta crocante.",
       "precio": 0,
       "emoji": "🍕",
       "opciones": [
        {
         "n": "Individual",
         "p": 16000
        },
        {
         "n": "8 porciones",
         "p": 24000
        }
       ]
      },
      {
       "id": "bp9",
       "nombre": "Fugazzeta rellena",
       "detalle": "Salsa estilo italiano, muzzarella, cebolla, orégano y aceitunas. 8 porciones.",
       "precio": 27000,
       "emoji": "🍕"
      }
     ]
    },
    {
     "id": "burgers",
     "nombre": "Burgers",
     "items": [
      {
       "id": "bb1",
       "nombre": "Clásica",
       "detalle": "Medallón smash, cheddar, lechuga, tomate y salsa de la casa.",
       "precio": 14000,
       "emoji": "🍔"
      },
      {
       "id": "bb2",
       "nombre": "Pecadora",
       "detalle": "Medallón smash, doble cheddar, bacon crocante y salsa BBQ.",
       "precio": 14000,
       "emoji": "🍔"
      },
      {
       "id": "bb3",
       "nombre": "Chacho",
       "detalle": "Medallón smash, jamón, huevo, cheddar, lechuga, tomate y salsa de la casa.",
       "precio": 16500,
       "emoji": "🍔"
      },
      {
       "id": "bb4",
       "nombre": "Full Bacon",
       "detalle": "Medallón smash, queso cheddar, bacon, lechuga, huevo, cebolla morada y salsa BBQ.",
       "precio": 16500,
       "emoji": "🍔"
      },
      {
       "id": "bb5",
       "nombre": "Bañada ⭐",
       "detalle": "Medallón smash, cheddar, bacon, baño de cheddar y salsa BBQ.",
       "precio": 17500,
       "emoji": "🍔"
      },
      {
       "id": "bb6",
       "nombre": "Bohemia Prime ⭐",
       "detalle": "Medallón smash, queso provolone, rúcula, cebolla asada, bacon y mayonesa con chimichurri.",
       "precio": 16500,
       "emoji": "🍔"
      }
     ]
    },
    {
     "id": "frituras",
     "nombre": "Frituras",
     "items": [
      {
       "id": "bf1",
       "nombre": "Papas bastón",
       "detalle": "Papas clásicas con salsa.",
       "precio": 11000,
       "emoji": "🍟"
      },
      {
       "id": "bf2",
       "nombre": "Papas con cheddar",
       "detalle": "",
       "precio": 11500,
       "emoji": "🍟"
      },
      {
       "id": "bf3",
       "nombre": "Papas con cheddar y bacon",
       "detalle": "Papas, cheddar fundido y bacon.",
       "precio": 12000,
       "emoji": "🍟"
      },
      {
       "id": "bf4",
       "nombre": "Pechuguitas de pollo",
       "detalle": "Rebozadas con cereal. Con la salsa de la casa y ketchup.",
       "precio": 15500,
       "emoji": "🍗"
      }
     ]
    },
    {
     "id": "panchos",
     "nombre": "Panchos gourmet",
     "items": [
      {
       "id": "bh1",
       "nombre": "Pancho simple",
       "detalle": "Salchicha, pan, aderezo a elección y papas pay.",
       "precio": 0,
       "emoji": "🌭"
      },
      {
       "id": "bh2",
       "nombre": "Pancho argento",
       "detalle": "Mayonesa, salsa criolla y papas pay.",
       "precio": 0,
       "emoji": "🌭"
      },
      {
       "id": "bh3",
       "nombre": "Pancho cheddar y bacon",
       "detalle": "",
       "precio": 0,
       "emoji": "🌭"
      },
      {
       "id": "bh4",
       "nombre": "Pancho Bohemia ⭐",
       "detalle": "Salsa estilo italiano, muzzarella, pimientos y aceitunas.",
       "precio": 0,
       "emoji": "🌭"
      },
      {
       "id": "bh5",
       "nombre": "Pancho mexicano",
       "detalle": "Guacamole y nachos crocantes.",
       "precio": 0,
       "emoji": "🌭"
      }
     ]
    },
    {
     "id": "bebidas",
     "nombre": "Bebidas sin alcohol",
     "items": [
      {
       "id": "bd1",
       "nombre": "Agua o soda",
       "detalle": "",
       "precio": 3500,
       "emoji": "💧"
      },
      {
       "id": "bd2",
       "nombre": "Agua saborizada",
       "detalle": "",
       "precio": 3500,
       "emoji": "🧃"
      },
      {
       "id": "bd3",
       "nombre": "Gaseosa en lata",
       "detalle": "Línea Pepsi.",
       "precio": 3000,
       "emoji": "🥤"
      },
      {
       "id": "bd4",
       "nombre": "Gaseosa",
       "detalle": "Línea Pepsi.",
       "precio": 4000,
       "emoji": "🥤"
      }
     ]
    }
   ]
  },
  {
   "slug": "el-patio",
   "nombre": "El Patio",
   "tipo": "Sandwichería",
   "descripcion": "Tu salida perfecta. Hamburguesas y sándwiches en pan gourmet, con o sin papas.",
   "logo": "/img/logo-patio.png",
   "color": "#a8853a",
   "whatsapp": "5493774503721",
   "instagram": "elpatio_curuzu",
   "direccion": "Av. Eva Duarte de Perón 3095 (acceso oeste)",
   "horario": {
    "dias": [],
    "abre": "20:00",
    "cierra": "23:59"
   },
   "horarioTexto": "Todos los días desde las 20:00",
   "categorias": [
    {
     "id": "hamburguesas",
     "nombre": "Hamburguesas",
     "items": [
      {
       "id": "pt1",
       "nombre": "Hamburguesa clásica",
       "detalle": "Pan gourmet, carne 100 g, queso tybo, tomate y salsa de la casa.",
       "precio": 0,
       "emoji": "🍔",
       "opciones": [
        {
         "n": "Sin papas",
         "p": 4500
        },
        {
         "n": "Con papas",
         "p": 6000
        }
       ]
      },
      {
       "id": "pt2",
       "nombre": "Hamburguesa especial",
       "detalle": "Pan gourmet, carne 100 g, queso cheddar, jamón, huevo, tomate, repollo y salsa de la casa.",
       "precio": 0,
       "emoji": "🍔",
       "opciones": [
        {
         "n": "Sin papas",
         "p": 5500
        },
        {
         "n": "Con papas",
         "p": 7000
        }
       ]
      },
      {
       "id": "pt3",
       "nombre": "Hamburguesa «El Patio»",
       "detalle": "Pan gourmet, carne doble 100 g, queso cheddar, panceta ahumada, huevo, tomate, repollo, cebolla caramelizada y salsa de la casa.",
       "precio": 0,
       "emoji": "🍔",
       "opciones": [
        {
         "n": "Sin papas",
         "p": 7000
        },
        {
         "n": "Con papas",
         "p": 8500
        }
       ]
      }
     ]
    },
    {
     "id": "sandwiches",
     "nombre": "Sándwiches",
     "items": [
      {
       "id": "pt4",
       "nombre": "Sándwich de milanesa «El Patio»",
       "detalle": "Pan gourmet, milanesa, queso cheddar, jamón, huevo, tomate, repollo, cebolla caramelizada y salsa de la casa.",
       "precio": 0,
       "emoji": "🥪",
       "opciones": [
        {
         "n": "Sin papas",
         "p": 8500
        },
        {
         "n": "Con papas",
         "p": 10000
        }
       ]
      },
      {
       "id": "pt5",
       "nombre": "Sándwich de pollo",
       "detalle": "Pan gourmet, pechuga de pollo, queso tybo, jamón, tomate, repollo y salsa de la casa.",
       "precio": 0,
       "emoji": "🥪",
       "opciones": [
        {
         "n": "Sin papas",
         "p": 7000
        },
        {
         "n": "Con papas",
         "p": 8500
        }
       ]
      },
      {
       "id": "pt6",
       "nombre": "Sándwich de lomito",
       "detalle": "Pan gourmet, lomito, queso tybo, jamón, tomate y salsa de la casa.",
       "precio": 0,
       "emoji": "🥩",
       "opciones": [
        {
         "n": "Sin papas",
         "p": 7000
        },
        {
         "n": "Con papas",
         "p": 8500
        }
       ]
      },
      {
       "id": "pt7",
       "nombre": "Sándwich de lomito «El Patio»",
       "detalle": "Pan gourmet, lomito, queso cheddar, jamón, huevo, tomate, repollo, cebolla caramelizada y salsa de la casa.",
       "precio": 0,
       "emoji": "🥩",
       "opciones": [
        {
         "n": "Sin papas",
         "p": 8000
        },
        {
         "n": "Con papas",
         "p": 9500
        }
       ]
      },
      {
       "id": "pt8",
       "nombre": "Sándwich de bondiola",
       "detalle": "Pan gourmet, bondiola, tomate, repollo, cebolla caramelizada y salsa de la casa.",
       "precio": 0,
       "emoji": "🥪",
       "opciones": [
        {
         "n": "Sin papas",
         "p": 9000
        },
        {
         "n": "Con papas",
         "p": 10500
        }
       ]
      },
      {
       "id": "pt9",
       "nombre": "Sándwich de picaña",
       "detalle": "Pan gourmet, picaña, tomate, repollo, cebolla caramelizada y salsa de la casa.",
       "precio": 0,
       "emoji": "🥩",
       "opciones": [
        {
         "n": "Sin papas",
         "p": 9000
        },
        {
         "n": "Con papas",
         "p": 10500
        }
       ]
      }
     ]
    }
   ]
  }
 ]
};
