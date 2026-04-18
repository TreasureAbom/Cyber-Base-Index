"""
Backend API Tests for NEW FEATURES (Iteration 5)
Tests: Chat, Activity, Missing Brainrots, Brainrot CRUD, Settings
"""
import pytest
import requests
import os
import time

BASE_URL = os.environ.get('REACT_APP_BACKEND_URL', '').rstrip('/')

# Test credentials
ADMIN_EMAIL = "admin@brainrot.com"
ADMIN_PASSWORD = "BrainrotAdmin123!"
FRIEND_EMAIL = "friend@test.com"
FRIEND_PASSWORD = "TestPass123!"


def get_admin_session():
    """Helper to get authenticated admin session"""
    session = requests.Session()
    response = session.post(f"{BASE_URL}/api/auth/login", json={
        "email": ADMIN_EMAIL,
        "password": ADMIN_PASSWORD
    })
    assert response.status_code == 200, f"Admin login failed: {response.text}"
    return session


class TestSettings:
    """Settings API tests - GET/PUT /api/settings"""
    
    def test_get_settings_returns_estimated_total(self):
        """Test GET /api/settings returns estimated_total"""
        session = get_admin_session()
        response = session.get(f"{BASE_URL}/api/settings")
        assert response.status_code == 200, f"Failed: {response.text}"
        
        data = response.json()
        assert "estimated_total" in data, "Response missing 'estimated_total'"
        assert isinstance(data["estimated_total"], int), "estimated_total should be int"
        print(f"GET /api/settings: estimated_total = {data['estimated_total']}")
    
    def test_put_settings_updates_estimated_total(self):
        """Test PUT /api/settings updates estimated_total"""
        session = get_admin_session()
        
        # Get current value
        current = session.get(f"{BASE_URL}/api/settings").json()
        original_total = current["estimated_total"]
        
        # Update to new value
        new_total = 250
        response = session.put(f"{BASE_URL}/api/settings", json={
            "estimated_total": new_total
        })
        assert response.status_code == 200, f"PUT failed: {response.text}"
        
        data = response.json()
        assert data["estimated_total"] == new_total, f"Expected {new_total}, got {data['estimated_total']}"
        
        # Verify with GET
        verify = session.get(f"{BASE_URL}/api/settings").json()
        assert verify["estimated_total"] == new_total, "GET should return updated value"
        
        # Restore original
        session.put(f"{BASE_URL}/api/settings", json={"estimated_total": original_total})
        
        print(f"PUT /api/settings: updated estimated_total to {new_total}, then restored to {original_total}")
    
    def test_put_settings_requires_auth(self):
        """Test PUT /api/settings requires authentication"""
        response = requests.put(f"{BASE_URL}/api/settings", json={"estimated_total": 100})
        assert response.status_code == 401, f"Should require auth: {response.status_code}"
        print("PUT /api/settings correctly requires authentication")


class TestChat:
    """Chat API tests - GET/POST /api/chat"""
    
    def test_get_chat_requires_auth(self):
        """Test GET /api/chat requires authentication"""
        response = requests.get(f"{BASE_URL}/api/chat")
        assert response.status_code == 401, f"Should require auth: {response.status_code}"
        print("GET /api/chat correctly requires authentication")
    
    def test_post_chat_requires_auth(self):
        """Test POST /api/chat requires authentication"""
        response = requests.post(f"{BASE_URL}/api/chat", json={"message": "test"})
        assert response.status_code == 401, f"Should require auth: {response.status_code}"
        print("POST /api/chat correctly requires authentication")
    
    def test_get_chat_returns_messages(self):
        """Test GET /api/chat returns list of messages"""
        session = get_admin_session()
        response = session.get(f"{BASE_URL}/api/chat")
        assert response.status_code == 200, f"Failed: {response.text}"
        
        data = response.json()
        assert isinstance(data, list), "Response should be a list"
        print(f"GET /api/chat: returned {len(data)} messages")
    
    def test_post_chat_sends_message(self):
        """Test POST /api/chat sends a message"""
        session = get_admin_session()
        
        test_message = f"Test message {int(time.time())}"
        response = session.post(f"{BASE_URL}/api/chat", json={
            "message": test_message
        })
        assert response.status_code == 200, f"POST failed: {response.text}"
        
        data = response.json()
        assert "user_name" in data, "Response missing 'user_name'"
        assert "message" in data, "Response missing 'message'"
        assert "timestamp" in data, "Response missing 'timestamp'"
        assert data["message"] == test_message, f"Message mismatch: {data['message']}"
        
        print(f"POST /api/chat: sent message '{test_message}'")
    
    def test_chat_message_appears_in_list(self):
        """Test that sent message appears in GET /api/chat"""
        session = get_admin_session()
        
        # Send a unique message
        unique_msg = f"Unique test {int(time.time())}"
        session.post(f"{BASE_URL}/api/chat", json={"message": unique_msg})
        
        # Get messages
        messages = session.get(f"{BASE_URL}/api/chat").json()
        
        # Find our message
        found = any(m["message"] == unique_msg for m in messages)
        assert found, f"Message '{unique_msg}' not found in chat list"
        
        print(f"Chat message '{unique_msg}' appears in list")
    
    def test_chat_message_truncated_at_500_chars(self):
        """Test that messages are truncated at 500 characters"""
        session = get_admin_session()
        
        long_message = "A" * 600  # 600 chars
        response = session.post(f"{BASE_URL}/api/chat", json={"message": long_message})
        assert response.status_code == 200, f"POST failed: {response.text}"
        
        data = response.json()
        assert len(data["message"]) == 500, f"Message should be truncated to 500 chars, got {len(data['message'])}"
        
        print("Chat message correctly truncated at 500 characters")


class TestActivity:
    """Activity API tests - GET /api/activity"""
    
    def test_get_activity_requires_auth(self):
        """Test GET /api/activity requires authentication"""
        response = requests.get(f"{BASE_URL}/api/activity")
        assert response.status_code == 401, f"Should require auth: {response.status_code}"
        print("GET /api/activity correctly requires authentication")
    
    def test_get_activity_returns_list(self):
        """Test GET /api/activity returns list of activities"""
        session = get_admin_session()
        response = session.get(f"{BASE_URL}/api/activity")
        assert response.status_code == 200, f"Failed: {response.text}"
        
        data = response.json()
        assert isinstance(data, list), "Response should be a list"
        print(f"GET /api/activity: returned {len(data)} activities")
    
    def test_activity_logged_on_collection_toggle(self):
        """Test that toggling collection creates activity entry"""
        session = get_admin_session()
        
        # Toggle a brainrot
        test_id = "brainrot_90"
        session.post(f"{BASE_URL}/api/progress/toggle", json={"brainrot_id": test_id})
        
        # Check activity
        activities = session.get(f"{BASE_URL}/api/activity").json()
        
        # Find activity for our brainrot
        found = any(a.get("brainrot_id") == test_id for a in activities)
        assert found, f"Activity for {test_id} not found"
        
        # Check activity structure
        if activities:
            activity = next((a for a in activities if a.get("brainrot_id") == test_id), None)
            if activity:
                assert "action" in activity, "Activity missing 'action'"
                assert "brainrot_name" in activity, "Activity missing 'brainrot_name'"
                assert "user_name" in activity, "Activity missing 'user_name'"
                assert "timestamp" in activity, "Activity missing 'timestamp'"
                assert activity["action"] in ["added", "removed"], f"Invalid action: {activity['action']}"
        
        # Toggle back to restore state
        session.post(f"{BASE_URL}/api/progress/toggle", json={"brainrot_id": test_id})
        
        print(f"Activity logged for collection toggle of {test_id}")


class TestMissingBrainrots:
    """Missing Brainrots API tests - GET /api/brainrots/missing"""
    
    def test_get_missing_requires_auth(self):
        """Test GET /api/brainrots/missing requires authentication"""
        response = requests.get(f"{BASE_URL}/api/brainrots/missing")
        assert response.status_code == 401, f"Should require auth: {response.status_code}"
        print("GET /api/brainrots/missing correctly requires authentication")
    
    def test_get_missing_returns_uncollected(self):
        """Test GET /api/brainrots/missing returns uncollected brainrots"""
        session = get_admin_session()
        
        # Get progress to know what's collected
        progress = session.get(f"{BASE_URL}/api/progress").json()
        collected_ids = set(progress["collected_ids"])
        
        # Get missing
        response = session.get(f"{BASE_URL}/api/brainrots/missing")
        assert response.status_code == 200, f"Failed: {response.text}"
        
        missing = response.json()
        assert isinstance(missing, list), "Response should be a list"
        
        # Verify none of the missing are in collected
        for item in missing:
            assert item["id"] not in collected_ids, f"{item['id']} is collected but in missing list"
        
        # Verify structure
        if missing:
            item = missing[0]
            assert "id" in item, "Missing item should have 'id'"
            assert "name" in item, "Missing item should have 'name'"
            assert "rarity" in item, "Missing item should have 'rarity'"
        
        print(f"GET /api/brainrots/missing: {len(missing)} uncollected brainrots")
    
    def test_missing_count_matches_total_minus_collected(self):
        """Test missing count = total - collected"""
        session = get_admin_session()
        
        progress = session.get(f"{BASE_URL}/api/progress").json()
        missing = session.get(f"{BASE_URL}/api/brainrots/missing").json()
        
        expected_missing = progress["total"] - progress["collected_count"]
        actual_missing = len(missing)
        
        assert actual_missing == expected_missing, \
            f"Missing count mismatch: expected {expected_missing}, got {actual_missing}"
        
        print(f"Missing count correct: {actual_missing} = {progress['total']} - {progress['collected_count']}")


class TestBrainrotCRUD:
    """Brainrot CRUD API tests - POST/PUT/DELETE /api/brainrots"""
    
    def test_create_brainrot_requires_auth(self):
        """Test POST /api/brainrots requires authentication"""
        response = requests.post(f"{BASE_URL}/api/brainrots", json={
            "name": "Test Brainrot",
            "rarity": "common"
        })
        assert response.status_code == 401, f"Should require auth: {response.status_code}"
        print("POST /api/brainrots correctly requires authentication")
    
    def test_create_brainrot(self):
        """Test POST /api/brainrots creates a new brainrot"""
        session = get_admin_session()
        
        test_name = f"TEST_Brainrot_{int(time.time())}"
        payload = {
            "name": test_name,
            "source": "Obtainable",
            "rarity": "epic",
            "acquisition_method": "Lucky Block"
        }
        
        response = session.post(f"{BASE_URL}/api/brainrots", json=payload)
        assert response.status_code == 200, f"Create failed: {response.text}"
        
        data = response.json()
        assert "id" in data, "Response missing 'id'"
        assert data["name"] == test_name, f"Name mismatch: {data['name']}"
        assert data["rarity"] == "epic", f"Rarity mismatch: {data['rarity']}"
        assert data["source"] == "Obtainable", f"Source mismatch: {data['source']}"
        
        # Verify it appears in list
        brainrots = session.get(f"{BASE_URL}/api/brainrots").json()
        found = any(b["name"] == test_name for b in brainrots)
        assert found, f"Created brainrot '{test_name}' not found in list"
        
        # Cleanup - delete it
        session.delete(f"{BASE_URL}/api/brainrots/{data['id']}")
        
        print(f"POST /api/brainrots: created '{test_name}' with id {data['id']}")
    
    def test_create_brainrot_auto_category(self):
        """Test that category is auto-detected from acquisition_method"""
        session = get_admin_session()
        
        test_name = f"TEST_AutoCat_{int(time.time())}"
        payload = {
            "name": test_name,
            "rarity": "rare",
            "acquisition_method": "Fishing"
        }
        
        response = session.post(f"{BASE_URL}/api/brainrots", json=payload)
        assert response.status_code == 200, f"Create failed: {response.text}"
        
        data = response.json()
        assert data["category"] == "Fishing", f"Category should be auto-detected as 'Fishing', got '{data['category']}'"
        
        # Cleanup
        session.delete(f"{BASE_URL}/api/brainrots/{data['id']}")
        
        print(f"Category auto-detected: acquisition_method='Fishing' -> category='Fishing'")
    
    def test_update_brainrot_requires_auth(self):
        """Test PUT /api/brainrots/{id} requires authentication"""
        response = requests.put(f"{BASE_URL}/api/brainrots/brainrot_1", json={"name": "Updated"})
        assert response.status_code == 401, f"Should require auth: {response.status_code}"
        print("PUT /api/brainrots/{id} correctly requires authentication")
    
    def test_update_brainrot(self):
        """Test PUT /api/brainrots/{id} updates a brainrot"""
        session = get_admin_session()
        
        # Create a test brainrot first
        test_name = f"TEST_Update_{int(time.time())}"
        create_resp = session.post(f"{BASE_URL}/api/brainrots", json={
            "name": test_name,
            "rarity": "common"
        })
        created = create_resp.json()
        brainrot_id = created["id"]
        
        # Update it
        new_name = f"TEST_Updated_{int(time.time())}"
        update_resp = session.put(f"{BASE_URL}/api/brainrots/{brainrot_id}", json={
            "name": new_name,
            "rarity": "legendary"
        })
        assert update_resp.status_code == 200, f"Update failed: {update_resp.text}"
        
        updated = update_resp.json()
        assert updated["name"] == new_name, f"Name not updated: {updated['name']}"
        assert updated["rarity"] == "legendary", f"Rarity not updated: {updated['rarity']}"
        
        # Verify with GET
        brainrots = session.get(f"{BASE_URL}/api/brainrots").json()
        found = next((b for b in brainrots if b["id"] == brainrot_id), None)
        assert found is not None, f"Brainrot {brainrot_id} not found"
        assert found["name"] == new_name, "GET should return updated name"
        
        # Cleanup
        session.delete(f"{BASE_URL}/api/brainrots/{brainrot_id}")
        
        print(f"PUT /api/brainrots/{brainrot_id}: updated name and rarity")
    
    def test_update_nonexistent_brainrot_returns_404(self):
        """Test PUT /api/brainrots/{id} returns 404 for non-existent id"""
        session = get_admin_session()
        
        response = session.put(f"{BASE_URL}/api/brainrots/nonexistent_999", json={"name": "Test"})
        assert response.status_code == 404, f"Should return 404: {response.status_code}"
        
        print("PUT /api/brainrots/{id} correctly returns 404 for non-existent id")
    
    def test_delete_brainrot_requires_auth(self):
        """Test DELETE /api/brainrots/{id} requires authentication"""
        response = requests.delete(f"{BASE_URL}/api/brainrots/brainrot_1")
        assert response.status_code == 401, f"Should require auth: {response.status_code}"
        print("DELETE /api/brainrots/{id} correctly requires authentication")
    
    def test_delete_brainrot(self):
        """Test DELETE /api/brainrots/{id} removes a brainrot"""
        session = get_admin_session()
        
        # Create a test brainrot first
        test_name = f"TEST_Delete_{int(time.time())}"
        create_resp = session.post(f"{BASE_URL}/api/brainrots", json={
            "name": test_name,
            "rarity": "common"
        })
        created = create_resp.json()
        brainrot_id = created["id"]
        
        # Delete it
        delete_resp = session.delete(f"{BASE_URL}/api/brainrots/{brainrot_id}")
        assert delete_resp.status_code == 200, f"Delete failed: {delete_resp.text}"
        
        data = delete_resp.json()
        assert data["deleted"] == brainrot_id, f"Deleted id mismatch: {data['deleted']}"
        
        # Verify it's gone
        brainrots = session.get(f"{BASE_URL}/api/brainrots").json()
        found = any(b["id"] == brainrot_id for b in brainrots)
        assert not found, f"Brainrot {brainrot_id} should be deleted"
        
        print(f"DELETE /api/brainrots/{brainrot_id}: successfully deleted")
    
    def test_delete_nonexistent_brainrot_returns_404(self):
        """Test DELETE /api/brainrots/{id} returns 404 for non-existent id"""
        session = get_admin_session()
        
        response = session.delete(f"{BASE_URL}/api/brainrots/nonexistent_999")
        assert response.status_code == 404, f"Should return 404: {response.status_code}"
        
        print("DELETE /api/brainrots/{id} correctly returns 404 for non-existent id")
    
    def test_delete_cleans_up_from_global_state(self):
        """Test that deleting a brainrot removes it from collected and StoreDisco"""
        session = get_admin_session()
        
        # Create a test brainrot
        test_name = f"TEST_Cleanup_{int(time.time())}"
        create_resp = session.post(f"{BASE_URL}/api/brainrots", json={
            "name": test_name,
            "rarity": "rare"
        })
        created = create_resp.json()
        brainrot_id = created["id"]
        
        # Collect it
        session.post(f"{BASE_URL}/api/progress/toggle", json={"brainrot_id": brainrot_id})
        
        # Assign to StoreDisco
        session.post(f"{BASE_URL}/api/store-discos/assign", json={
            "brainrot_id": brainrot_id,
            "account": "StoreDisco01"
        })
        
        # Verify it's in both
        progress = session.get(f"{BASE_URL}/api/progress").json()
        assert brainrot_id in progress["collected_ids"], "Should be collected"
        
        sd = session.get(f"{BASE_URL}/api/store-discos").json()
        assert brainrot_id in sd["accounts"]["StoreDisco01"], "Should be in StoreDisco01"
        
        # Delete the brainrot
        session.delete(f"{BASE_URL}/api/brainrots/{brainrot_id}")
        
        # Verify it's removed from both
        progress_after = session.get(f"{BASE_URL}/api/progress").json()
        assert brainrot_id not in progress_after["collected_ids"], "Should be removed from collected"
        
        sd_after = session.get(f"{BASE_URL}/api/store-discos").json()
        assert brainrot_id not in sd_after["accounts"]["StoreDisco01"], "Should be removed from StoreDisco01"
        
        print(f"DELETE /api/brainrots/{brainrot_id}: cleaned up from collected and StoreDisco")


class TestRarities:
    """Test rarities endpoint"""
    
    def test_get_rarities_returns_ordered_list(self):
        """Test GET /api/brainrots/rarities returns ordered list"""
        response = requests.get(f"{BASE_URL}/api/brainrots/rarities")
        assert response.status_code == 200, f"Failed: {response.text}"
        
        data = response.json()
        assert isinstance(data, list), "Response should be a list"
        
        # Check expected rarities exist
        expected = ["common", "rare", "epic", "legendary", "mythic", "brainrot god", "secret", "og"]
        for rarity in expected:
            assert rarity in data, f"Expected rarity '{rarity}' not found"
        
        print(f"GET /api/brainrots/rarities: {data}")


class TestManagePageIntegration:
    """Integration tests for Manage page functionality"""
    
    def test_full_crud_workflow(self):
        """Test complete Create -> Read -> Update -> Delete workflow"""
        session = get_admin_session()
        
        # CREATE
        test_name = f"TEST_CRUD_{int(time.time())}"
        create_resp = session.post(f"{BASE_URL}/api/brainrots", json={
            "name": test_name,
            "source": "Unobtainable",
            "rarity": "mythic",
            "acquisition_method": "Event"
        })
        assert create_resp.status_code == 200, f"Create failed: {create_resp.text}"
        created = create_resp.json()
        brainrot_id = created["id"]
        print(f"1. CREATE: {test_name} -> {brainrot_id}")
        
        # READ - verify in list
        brainrots = session.get(f"{BASE_URL}/api/brainrots").json()
        found = next((b for b in brainrots if b["id"] == brainrot_id), None)
        assert found is not None, "Created brainrot not found in list"
        assert found["name"] == test_name
        assert found["rarity"] == "mythic"
        assert found["category"] == "Event"  # Auto-detected
        print(f"2. READ: verified {brainrot_id} in list")
        
        # UPDATE
        new_name = f"TEST_CRUD_Updated_{int(time.time())}"
        update_resp = session.put(f"{BASE_URL}/api/brainrots/{brainrot_id}", json={
            "name": new_name,
            "rarity": "secret",
            "source": "Obtainable"
        })
        assert update_resp.status_code == 200, f"Update failed: {update_resp.text}"
        updated = update_resp.json()
        assert updated["name"] == new_name
        assert updated["rarity"] == "secret"
        assert updated["source"] == "Obtainable"
        print(f"3. UPDATE: {brainrot_id} -> name={new_name}, rarity=secret")
        
        # DELETE
        delete_resp = session.delete(f"{BASE_URL}/api/brainrots/{brainrot_id}")
        assert delete_resp.status_code == 200, f"Delete failed: {delete_resp.text}"
        
        # Verify deleted
        brainrots_after = session.get(f"{BASE_URL}/api/brainrots").json()
        found_after = any(b["id"] == brainrot_id for b in brainrots_after)
        assert not found_after, "Brainrot should be deleted"
        print(f"4. DELETE: {brainrot_id} removed")
        
        print("Full CRUD workflow completed successfully")


if __name__ == "__main__":
    pytest.main([__file__, "-v"])
