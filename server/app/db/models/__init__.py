"""Import every model module here so Alembic sees it (one module per aggregate)."""

from app.db.models.auth import AuthToken
from app.db.models.carts import Cart, CartItem, CartMember, GroupMessage
from app.db.models.catalog import Dish, Restaurant
from app.db.models.conversations import ConversationMessage, ConversationSession
from app.db.models.orders import Order, OrderConfirmation, OrderItem
from app.db.models.users import User, UserProfile

__all__ = [
    "AuthToken",
    "Cart",
    "CartItem",
    "CartMember",
    "ConversationMessage",
    "ConversationSession",
    "Dish",
    "GroupMessage",
    "Order",
    "OrderConfirmation",
    "OrderItem",
    "Restaurant",
    "User",
    "UserProfile",
]
