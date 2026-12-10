USE kanto_co_db;

INSERT INTO menu_categories (category_name) VALUES
('Foods'), ('Drinks'), ('Side Dishes'), ('Desserts');

INSERT INTO menu_items (category_id, item_name, description, price) VALUES
(1, 'Special Fried Chicken', 'Crispy golden-fried seasoned chicken paired with steamed rice and rich house gravy.', 149.00),
(1, 'Beef Salpicao', 'Tender seared beef cubes tossed in savory garlic butter sauce, served with steamed rice.', 189.00),
(1, 'Pangasius in Oyster', 'Pan-seared cream dory fillet glazed in savory oyster garlic sauce with steamed rice.', 159.00),
(1, 'Kaldereta', 'Slow-simmered beef stew in rich tomato sauce with tender potatoes, carrots, and steamed rice.', 179.00),
(1, 'Shrimp Bacon', 'Juicy shrimp wrapped in smoky crispy bacon, finished with a sweet-savory glaze and steamed rice.', 199.00),
(2, 'House Blend Iced Tea', 'Freshly brewed house blend black tea with a refreshing hint of lemon over ice.', 49.00),
(2, 'Regular Cola', 'Ice-cold classic carbonated cola beverage.', 45.00),
(2, 'Cucumber Lemonade', 'Chilled blend of crisp cucumber juice and zesty freshly squeezed lemon.', 59.00),
(2, 'Water', 'Chilled purified drinking water.', 25.00),
(2, 'Iced Coffee', 'Bold brewed espresso poured over ice with creamy milk and a touch of sweetness.', 79.00),
(2, 'Strawberry Shake', 'Thick, creamy blended milkshake made with sweet strawberries and topped with whipped cream.', 89.00),
(3, 'Mashed Potato', 'Smooth, buttery whipped potatoes topped with warm, savory brown gravy.', 59.00),
(3, 'Roasted Broccoli', 'Tender-crisp broccoli florets oven-roasted with garlic, olive oil, and a pinch of sea salt.', 69.00),
(3, 'Salad', 'Crisp garden greens, cherry tomatoes, and cucumbers tossed in a light house vinaigrette.', 79.00),
(3, 'Potato Marble', 'Bite-sized baby potatoes roasted with garlic butter and herbs until golden brown.', 65.00),
(3, 'Creamy Carbonary', 'Al dente pasta tossed in a rich parmesan cream sauce with smoky bacon bits.', 99.00),
(4, 'Banana Split', 'Fresh sliced bananas topped with vanilla, chocolate, and strawberry ice cream, whipped cream, and syrup.', 109.00),
(4, 'Leche Flan', 'Rich, velvety steamed custard topped with a smooth golden caramel glaze.', 79.00),
(4, 'Halo-Halo', 'Classic Filipino shaved ice layered with sweet beans, jellies, evaporated milk, and leche flan.', 99.00),
(4, 'Tiramisu', 'Espresso-soaked ladyfingers layered with light mascarpone cream and a dusting of cocoa powder.', 119.00),
(4, 'Chocolate Sundae', 'Creamy vanilla soft-serve drizzled with warm chocolate fudge and topped with crushed peanuts.', 69.00);
