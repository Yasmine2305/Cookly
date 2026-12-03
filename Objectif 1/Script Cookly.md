**Speaker 1: Hook and problem (slides 1 and 2)**



Slide 1: Title



“Good evening everyone. Before starting this presentation, let me ask you a question. Think about the last time you wanted to cook something good. Where was the recipe? In a screenshot? In a notebook? In a video you can’t find anymore?



Well, we are here to present Cookly: your kitchen, connected.”



Slide 2: The problem



“Today, recipes are scattered everywhere. It is easy to lose access to your favorite ones. It is also hard to find reliable recipes with real feedback. And family recipes, the ones our grandmothers never wrote down properly, risk being lost forever.



But there is one more problem that nobody talks about. Once you choose a recipe, you still have to answer two questions: what do I already have in my fridge, and where do I buy the rest?



Apps like Cookpad, Tasty and Yummly are big recipe catalogs. Cookly starts from somewhere else: your fridge, your family and your city. My teammate will show you how.”



**Speaker 2: Solution and core features (slides 3 and 4)**



Slide 3: Our solution



“Thank you. Cookly is one app with three experiences.



First, My Cookbook: a private space to organize your recipes by category, keep them private or publish them, and save family recipes together with their story. It is available offline.



Second, the Community: you share your creations with photos, people rate and comment, and the author gets a push notification when someone comments.



Third, the Smart Kitchen: recipes based on the ingredients you have, a shopping list with a meal planner, the nearest store on Google Maps, and a cooking mode. This third part is what makes Cookly different.”



Slide 4: The functional core



“Everything starts from a solid core, and this is the part we will build first. Users can create an account and sign in, edit, delete, and categorize recipes. They can search and filter, rate, comment and save favorites, upload photos, see top-rated and trending recipes, and follow their favorite cooks. This core is already a complete recipe-sharing app. Now let’s see what we add on top.”



**Speaker 3: Differentiators (slide 5)**



Slide 5: What makes Cookly different



“These are the ideas that make Cookly stand out, and I want to be clear and honest about how we will handle them. We will not promise to build everything in seven weeks. We will deliver a selection of these features, starting with the ones that matter most, and the rest will come if time allows. But these are the ideas we have designed, so let me present them.



Smart fridge: you tell Cookly what you have and it suggests recipes you can cook right now. Less waste and fewer trips to the store.



Tunisian heritage: a dedicated Tunisian cuisine section, and family recipes saved with the cook’s name, story and photo. This is how we protect culinary memory.



Planner and shopping: you plan your week and Cookly builds one shopping list, minus what is already in your fridge.



Cooking mode: step-by-step view, a timer for each step, and the screen stays awake while your hands are busy.



Offline mode: your cookbook stays available without internet.



And Where to buy, which is the one my teammate will detail next.”



**Speaker 4: APIs and user journey (slides 6 and 7)**



Slide 6: Connected to external servers



“Cookly does not live alone. It connects to external servers through APIs, and this is a core requirement of our course.



Our first two integrations are our priority. Google Maps Platform: when you are missing ingredients, Cookly finds the supermarkets near you. Push notifications, using Expo Notifications on top of Firebase Cloud Messaging: when someone comments on your recipe, a database trigger calls a server function, which sends the notification to your phone. The same system handles cooking timers and meal-plan reminders.



Then, if time allows, Open Food Facts lets you scan a barcode to fill your pantry, and a generative AI API could turn a photo of a handwritten family recipe into a structured one.”



Slide 7: From inspiration to plate



“Let me make this concrete with Lena, a 22-year-old student on a tight budget. She discovers a well-rated lentil stew in the community. She adds it to her week, and her shopping list excludes what she already has. Maps shows her the nearest open store. A notification reminds her on shopping day. Then she cooks with the screen on and one timer per step. And finally she shares a photo and a rating, and the author receives a notification. One app, from inspiration to plate.”



**Speaker 5: Technical choices (slides 8 and 9)**



Slide 8: Mobile framework comparison



“We did not choose our technology by habit. We compared four options on the course criteria: React Native with Expo, Flutter, Kotlin native, and a PWA with Ionic.



Kotlin native gives full access to the phone, but development is slow, the maintenance cost is high, and it covers Android only. A PWA is easy and cheap, but its access to native features is limited. Flutter is very good, but our team would have to learn Dart.



React Native with Expo gives us one codebase for iOS and Android, native components, fast development, good access to native features through libraries, and the lowest learning curve for us, because our team already knows JavaScript.”



Slide 9: Why not the others?



“The same logic applies to our backend and services.



For the database, we chose Supabase with PostgreSQL instead of Firebase or MongoDB, because recipes, ingredients and ratings are highly relational, and NoSQL would force us to duplicate data. A custom backend would mean building authentication and security ourselves.



For images, Supabase Storage reuses the same access rules as the database. For notifications, Expo wraps FCM and APNs, so we have one API for iOS and Android. And for maps, we chose Google Maps because opening hours and the ‘open now’ status are more reliable with Google Places.”



**Speaker 6: Users, plan and closing (slides 10, 11 and 12)**



Slide 10: Target users



“So, who is Cookly for? University students living independently, young adults learning to cook, families preserving traditional recipes, home cooks who like sharing, and anyone looking for meal inspiration.



Meet Lena again. Before Cookly, her recipes are in four different apps, she forgets what is in the fridge, and her shopping is unplanned and costly. With Cookly, she has one cookbook, even offline, suggestions based on her fridge, and a planner with the nearest store.”



Slide 11: Seven-week roadmap



“Our plan is realistic. In the first three weeks we set up the project: requirements, mockups, database design, authentication and security rules. In weeks four and five we build the cookbook and the community, including push notifications. In week six we start the smart kitchen: Google Maps, fridge matching, shopping list and cooking mode. Week seven is for offline mode, testing, and the final demo.



Our priorities are clear. The must-haves are the core app, push notifications and Google Maps. Then come the fridge match, cooking mode and shopping list. Offline mode and the AI scan are bonuses. Each innovation is an independent module, so nothing blocks the rest.”



Slide 12: Conclusion



“To conclude, Cookly is more than a recipe book. It helps you organize your cooking and preserve culinary heritage, discover new ideas, and cook smarter, with less waste and planned shopping, connected to your city.



Thank you for your attention. We would be happy to answer your questions.”

